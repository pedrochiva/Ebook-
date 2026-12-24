import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

const cors = {'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, x-client-info, apikey, content-type','Access-Control-Allow-Methods':'POST, OPTIONS'};
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', {headers:cors});
  try {
    const authHeader=req.headers.get('Authorization')||'';
    if(!authHeader.startsWith('Bearer ')) return new Response(JSON.stringify({error:'Não autenticado'}),{status:401,headers:{...cors,'Content-Type':'application/json'}});
    const url=Deno.env.get('SUPABASE_URL')!, anon=Deno.env.get('SUPABASE_ANON_KEY')!, service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const userClient=createClient(url,anon,{global:{headers:{Authorization:authHeader}}});
    const {data:{user},error:userError}=await userClient.auth.getUser();
    if(userError||!user) return new Response(JSON.stringify({error:'Sessão inválida'}),{status:401,headers:{...cors,'Content-Type':'application/json'}});
    const admin=createClient(url,service);
    const {data:profile}=await admin.from('profiles').select('role').eq('id',user.id).maybeSingle();
    if(profile?.role!=='admin') return new Response(JSON.stringify({error:'Apenas administradores podem enviar notificações'}),{status:403,headers:{...cors,'Content-Type':'application/json'}});
    const {notification_id}=await req.json();
    if(!notification_id) throw new Error('notification_id obrigatório');
    const {data:notice,error:noticeError}=await admin.from('notifications').select('id,title,body,user_id').eq('id',notification_id).single();
    if(noticeError||!notice) throw new Error('Notificação não encontrada');
    const pub=Deno.env.get('VAPID_PUBLIC_KEY')!, priv=Deno.env.get('VAPID_PRIVATE_KEY')!, subject=Deno.env.get('VAPID_SUBJECT')||'mailto:suporte@ebookhub.app';
    if(!pub||!priv) throw new Error('Chaves VAPID não configuradas');
    webpush.setVapidDetails(subject,pub,priv);
    let query=admin.from('push_subscriptions').select('id,endpoint,p256dh,auth,user_id');
    if(notice.user_id) query=query.eq('user_id',notice.user_id);
    const {data:subs,error:subsError}=await query;
    if(subsError) throw subsError;
    const payload=JSON.stringify({title:notice.title,body:notice.body,url:'/'});
    let sent=0,failed=0;
    for(const sub of subs||[]){
      try { await webpush.sendNotification({endpoint:sub.endpoint,keys:{p256dh:sub.p256dh,auth:sub.auth}},payload); sent++; }
      catch(err){ failed++; const status=(err as {statusCode?:number})?.statusCode; if(status===404||status===410) await admin.from('push_subscriptions').delete().eq('id',sub.id); }
    }
    return new Response(JSON.stringify({success:true,sent,failed}),{headers:{...cors,'Content-Type':'application/json'}});
  } catch(error) {
    return new Response(JSON.stringify({error:error instanceof Error?error.message:'Erro interno'}),{status:500,headers:{...cors,'Content-Type':'application/json'}});
  }
});
