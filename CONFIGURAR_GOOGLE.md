# Configuração do Google Login — EbookHub

O botão de autenticação já chama `signInWithOAuth({ provider: 'google' })`. Para o Google aceitar o login, é necessário configurar o fornecedor no Supabase e no Google Cloud.

1. No Google Cloud Console, cria/seleciona um projeto e configura o ecrã de consentimento OAuth.
2. Cria uma credencial OAuth do tipo **Web application**.
3. Em **Authorized redirect URIs**, adiciona o callback mostrado no Supabase em Authentication → Sign In / Providers → Google. Normalmente tem o formato `https://elqdidaqdvlcxreyesqc.supabase.co/auth/v1/callback`.
4. Copia o Client ID e Client Secret do Google para o fornecedor Google no Supabase.
5. Em Supabase → Authentication → URL Configuration, adiciona o domínio de produção `https://ebookhubb.vercel.app` à lista de Redirect URLs e, se usares preview, adiciona os URLs de preview necessários.
6. Guarda e testa o botão numa janela privada. O utilizador deve regressar a `/pages/minha-biblioteca.html`.

Não coloques o Client Secret no JavaScript, no ZIP ou no GitHub. Ele deve ficar apenas na configuração protegida do Supabase.
