# Edge Function: ebook-access

Estado no projecto EbookHub: publicada e activa (versão 2).

## Comportamento

- Aceita pedidos POST com `ebook_id` e `action` (`read` ou `download`).
- Permite ebooks gratuitos publicados sem sessão iniciada, desde que a permissão correspondente esteja activa.
- Para ebooks pagos, exige sessão Supabase válida e compra com estado `paid`; administradores e o autor proprietário também podem aceder.
- Cria URL assinada para o bucket privado `ebook-files`, com validade de 300 segundos.
- Nunca devolve caminhos internos nem usa a chave privilegiada no frontend.

## Segurança e configuração

A opção `verify_jwt` da plataforma está desligada (`false`) para que leitores possam abrir ebooks gratuitos sem login. Isto não torna o bucket público: o código valida publicação, ficheiro e permissões antes de assinar o URL. Para ebooks pagos, a função valida manualmente o JWT com `auth.getUser()` e verifica a compra na tabela `purchases`.

A função usa `SUPABASE_URL` e a chave secreta de servidor (`SUPABASE_SECRET_KEYS` ou `SUPABASE_SERVICE_ROLE_KEY`) apenas no ambiente Edge Function. Nunca copie essa chave para HTML, JavaScript do navegador ou repositórios públicos.

## Pedido do frontend

```js
const { data, error } = await supabase.functions.invoke('ebook-access', {
  body: { ebook_id: 'UUID_DO_EBOOK', action: 'read' }
});
```

Para descarregar, use `action: 'download'`.

## Pagamentos

O checkout ainda não está integrado. Não crie nem marque compras como pagas manualmente para simular pagamento. Só um fluxo de pagamento real, confirmado no servidor por webhook, deverá criar uma compra com estado `paid`.
