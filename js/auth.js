(() => {
  const form = document.querySelector('[data-auth-form]');
  const message = document.querySelector('[data-auth-message]');
  const submit = form?.querySelector('button[type="submit"]');
  const showMessage = (text, kind = 'info') => {
    if (!message) return;
    message.textContent = text;
    message.className = `auth-message ${kind}`;
    message.hidden = false;
  };
  const friendlyError = (error) => {
    const text = String(error?.message || '').toLowerCase();
    if (text.includes('invalid login credentials')) return 'Email ou palavra-passe incorretos.';
    if (text.includes('email not confirmed')) return 'Confirme o seu email antes de iniciar sessão.';
    if (text.includes('user already registered')) return 'Este email já tem uma conta. Experimente iniciar sessão.';
    if (text.includes('password should be at least')) return 'A palavra-passe é demasiado curta.';
    if (text.includes('rate limit')) return 'Foram feitas muitas tentativas. Aguarde um pouco e tente novamente.';
    return error?.message || 'Ocorreu um erro. Tente novamente.';
  };

  if (!window.supabase || !window.EBOOKHUB_SUPABASE_URL || !window.EBOOKHUB_SUPABASE_KEY) {
    if (form) showMessage('Não foi possível carregar a ligação ao Supabase. Verifique a ligação à internet e a configuração.', 'error');
    return;
  }
  const client = window.ebookHubSupabase || window.supabase.createClient(window.EBOOKHUB_SUPABASE_URL, window.EBOOKHUB_SUPABASE_KEY);
  window.ebookHubSupabase = client;

  const setBusy = (busy, label) => {
    if (!submit) return;
    submit.disabled = busy;
    submit.textContent = busy ? 'Aguarde…' : label;
  };

  if (form) {
    const mode = form.dataset.authForm;
    const originalLabel = submit?.textContent || 'Continuar';
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (!form.reportValidity()) return;
      const data = new FormData(form);
      setBusy(true, originalLabel);
      if (message) message.hidden = true;
      try {
        if (mode === 'register') {
          const name = String(data.get('name') || '').trim();
          const email = String(data.get('email') || '').trim();
          const password = String(data.get('password') || '');
          const accountType = String(data.get('account_type') || 'reader');
          const { data: result, error } = await client.auth.signUp({
            email,
            password,
            options: { data: { display_name: name, account_type: accountType === 'author' ? 'author' : 'reader' } }
          });
          if (error) throw error;
          if (result.session) {
            showMessage(accountType === 'author'
              ? 'Conta criada! O seu pedido de acesso como autor ficou pendente de aprovação.'
              : 'Conta criada com sucesso. Pode começar a explorar a EbookHub.', 'success');
            setTimeout(() => location.href = '../pages/minha-biblioteca.html', 1400);
          } else {
            showMessage('Registo recebido! Verifique a sua caixa de email e confirme o endereço antes de iniciar sessão. Se escolheu autor, o pedido de aprovação foi registado.', 'success');
          }
        } else if (mode === 'login') {
          const { data: result, error } = await client.auth.signInWithPassword({
            email: String(data.get('email') || '').trim(),
            password: String(data.get('password') || '')
          });
          if (error) throw error;
          showMessage('Sessão iniciada com sucesso. A abrir a sua biblioteca…', 'success');
          const next = new URLSearchParams(location.search).get('next');
          const destination = next && next.startsWith('/') && !next.startsWith('//') ? next : '../pages/minha-biblioteca.html';
          setTimeout(() => location.href = destination, 700);
        } else if (mode === 'reset') {
          const email = String(data.get('email') || '').trim();
          const { error } = await client.auth.resetPasswordForEmail(email, {
            redirectTo: `${location.origin}${location.pathname.replace(/pages\/recuperar\.html$/, 'pages/nova-palavra-passe.html')}`
          });
          if (error) throw error;
          showMessage('Se existir uma conta com esse email, receberá uma mensagem com as instruções para recuperar a palavra-passe.', 'success');
        } else if (mode === 'update-password') {
          const password = String(data.get('password') || '');
          const { error } = await client.auth.updateUser({ password });
          if (error) throw error;
          showMessage('Palavra-passe atualizada. Já pode entrar com a nova palavra-passe.', 'success');
          setTimeout(() => location.href = 'login.html', 1300);
        }
      } catch (error) {
        showMessage(friendlyError(error), 'error');
      } finally {
        setBusy(false, originalLabel);
      }
    });
  }

  document.querySelectorAll('[data-google-auth]').forEach(button => button.addEventListener('click', async () => {
    button.disabled = true; button.textContent = 'A ligar ao Google…';
    try { const redirectTo = `${location.origin}/pages/minha-biblioteca.html`; const { error } = await client.auth.signInWithOAuth({ provider: 'google', options: { redirectTo, queryParams: { prompt: 'select_account' } } }); if (error) throw error; }
    catch (error) { showMessage(friendlyError(error), 'error'); button.disabled = false; button.innerHTML = '<span aria-hidden="true">G</span> Continuar com Google'; }
  }));

  const logout = document.querySelector('[data-auth-logout]');
  if (logout) logout.addEventListener('click', async () => {
    logout.disabled = true;
    const { error } = await client.auth.signOut();
    if (error) showMessage(friendlyError(error), 'error');
    else location.href = '../index.html';
  });
})();
