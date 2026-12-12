import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};

function reply(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return reply(405, { error: "Método não permitido." });

  try {
    const url = Deno.env.get("SUPABASE_URL");
    const secretKeysRaw = Deno.env.get("SUPABASE_SECRET_KEYS");
    const legacyServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    let serviceKey = legacyServiceKey ?? "";

    if (secretKeysRaw) {
      const secretKeys = JSON.parse(secretKeysRaw);
      serviceKey = secretKeys.default ?? serviceKey;
    }
    if (!url || !serviceKey) {
      console.error("Missing server-side Supabase configuration.");
      return reply(500, { error: "Configuração do servidor incompleta." });
    }

    const authHeader = req.headers.get("Authorization");
    const token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : "";
    const supabase = createClient(url, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    let userId: string | null = null;
    if (token) {
      const { data: authData } = await supabase.auth.getUser(token);
      userId = authData.user?.id ?? null;
    }

    let body: { ebook_id?: string; action?: string };
    try { body = await req.json(); }
    catch { return reply(400, { error: "Pedido inválido." }); }

    const ebookId = body.ebook_id?.trim();
    const action = body.action;
    if (!ebookId || !/^[0-9a-f-]{36}$/i.test(ebookId)) {
      return reply(400, { error: "Identificador do ebook inválido." });
    }
    if (action !== "read" && action !== "download") {
      return reply(400, { error: "Ação inválida. Use read ou download." });
    }

    const { data: ebook, error: ebookError } = await supabase
      .from("ebooks")
      .select("id, title, author_id, file_path, file_format, price, status, allow_online_read, allow_download")
      .eq("id", ebookId)
      .maybeSingle();

    if (ebookError) {
      console.error("Ebook lookup failed:", ebookError.message);
      return reply(500, { error: "Não foi possível consultar o ebook." });
    }
    if (!ebook || ebook.status !== "published") {
      return reply(404, { error: "Ebook não encontrado ou não publicado." });
    }
    if (!ebook.file_path) {
      return reply(404, { error: "Este ebook ainda não tem um ficheiro disponível." });
    }
    if (action === "read" && !ebook.allow_online_read) {
      return reply(403, { error: "A leitura online não está autorizada para este ebook." });
    }
    if (action === "download" && !ebook.allow_download) {
      return reply(403, { error: "O download não está autorizado para este ebook." });
    }

    const isFree = Number(ebook.price) <= 0;
    if (!isFree) {
      if (!userId) {
        return reply(401, { error: "Este ebook é pago. Inicie sessão e confirme a compra para ter acesso." });
      }
      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", userId)
        .maybeSingle();
      if (profileError) {
        console.error("Profile lookup failed:", profileError.message);
        return reply(500, { error: "Não foi possível validar o perfil." });
      }

      const isAdmin = profile?.role === "admin";
      const isAuthorOwner = profile?.role === "author" && ebook.author_id === userId;
      if (!isAdmin && !isAuthorOwner) {
        const { data: purchase, error: purchaseError } = await supabase
          .from("purchases")
          .select("id")
          .eq("user_id", userId)
          .eq("ebook_id", ebook.id)
          .eq("status", "paid")
          .limit(1)
          .maybeSingle();
        if (purchaseError) {
          console.error("Purchase lookup failed:", purchaseError.message);
          return reply(500, { error: "Não foi possível confirmar a compra." });
        }
        if (!purchase) {
          return reply(402, { error: "Este ebook é pago. É necessária uma compra confirmada." });
        }
      }
    }

    const { data: signed, error: signError } = await supabase.storage
      .from("ebook-files")
      .createSignedUrl(ebook.file_path, 300, action === "download" ? { download: true } : {});
    if (signError || !signed?.signedUrl) {
      console.error("Signed URL creation failed:", signError?.message);
      return reply(500, { error: "Não foi possível preparar o acesso ao ficheiro." });
    }

    return reply(200, {
      url: signed.signedUrl,
      expires_in: 300,
      action,
      format: ebook.file_format,
      ebook: { id: ebook.id, title: ebook.title, format: ebook.file_format },
    });
  } catch (error) {
    console.error("ebook-access error:", error);
    return reply(500, { error: "Ocorreu um erro interno ao processar o pedido." });
  }
});
