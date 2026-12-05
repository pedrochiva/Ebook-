# EbookHub — pacote preparado para publicação na Vercel

## Conteúdo
Este pacote contém o frontend da EbookHub, incluindo:
- páginas públicas, login, registo, perfil e biblioteca;
- painel administrativo e secção de estatísticas;
- rotas limpas configuradas em `vercel.json`;
- integração com o projeto Supabase EbookHub.

## Publicar na Vercel

1. Extraia este ZIP. Os ficheiros `index.html`, `vercel.json`, `css/`, `js/`, `pages/` e `admin/` devem ficar directamente na raiz do projecto.
2. Crie/importa um repositório Git no GitHub com esses ficheiros na raiz.
3. Na Vercel, escolha **Add New → Project**, importe esse repositório e mantenha:
   - Framework Preset: **Other**
   - Root Directory: `./`
   - Build Command: vazio / **Override** desactivado
   - Output Directory: `./` (ou vazio, conforme a interface)
   - Install Command: vazio / **Override** desactivado
4. Clique em **Deploy**.
5. Depois do deploy, abra a página inicial e teste login, catálogo, biblioteca e painel administrativo.

## Supabase

O frontend já aponta para o projecto EbookHub:
`https://elqdidaqdvlcxreyesqc.supabase.co`

A chave incluída em `js/supabase-config.js` é uma publishable key destinada ao frontend. Nunca substitua por `service_role` nem por uma secret key.

Não é necessário restaurar a base de dados para publicar esta actualização. Não execute novamente migrations só por causa do deploy do frontend.

## URLs para testar após publicação

- `/`
- `/login`
- `/registo`
- `/biblioteca`
- `/minha-biblioteca`
- `/perfil`
- `/admin/index.html`

## Estatísticas administrativas

A página `admin/index.html` inclui a secção **Estatísticas da plataforma**. O carregamento depende de uma sessão autenticada com `profiles.role = 'admin'` e das políticas administrativas já existentes no Supabase. Os totais são consultados nas tabelas reais; a receita soma apenas registos de compra com estado `paid`.

## Google Login

O botão Google está preparado no frontend, mas só funcionará depois de activar o provider Google em Supabase Authentication e configurar as credenciais OAuth no Google Cloud. O callback OAuth é:

`https://elqdidaqdvlcxreyesqc.supabase.co/auth/v1/callback`

Depois de conhecer o domínio final da Vercel, adicione-o em Supabase → Authentication → URL Configuration (Site URL e Redirect URLs).

## Limites actuais

A publicação do frontend não cria um sistema de checkout. Não considere registos `paid` como prova de pagamento real sem um fluxo de pagamento e confirmação por servidor/webhook devidamente configurado.


### Correção de rotas de ebooks
A página de detalhes e o leitor agora obtêm o identificador tanto do parâmetro `?id=` como do caminho `/ebook/ID` ou `/leitor/ID`. Isto evita a mensagem incorreta “Ebook não encontrado” quando a plataforma mantém a rota amigável sem expor o parâmetro na query string.
