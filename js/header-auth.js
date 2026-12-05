(() => {
  const mount = document.querySelector('[data-account-nav]');
  if (location.pathname.startsWith('/admin')) return;
  if (!mount || !window.supabase || !window.EBOOKHUB_SUPABASE_URL || !window.EBOOKHUB_SUPABASE_KEY) return;
  const client = window.ebookHubSupabase || window.supabase.createClient(window.EBOOKHUB_SUPABASE_URL, window.EBOOKHUB_SUPABASE_KEY);
  window.ebookHubSupabase = client;
  const esc = value => String(value || '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const renderGuest = () => { mount.innerHTML = '<a href="/login">Entrar</a> <a class="btn" href="/registo">Criar conta</a>'; };
  const renderUser = async user => {
    let name = user.user_metadata?.display_name || user.user_metadata?.full_name || user.user_metadata?.name || user.email?.split('@')[0] || 'Utilizador';
    let avatar = user.user_metadata?.avatar_url || user.user_metadata?.picture || '';
    let role = 'reader';
    try { const { data } = await client.from('profiles').select('display_name,avatar_url,role').eq('id', user.id).maybeSingle(); if (data) { name = data.display_name || name; avatar = data.avatar_url || avatar; role = data.role || role; } } catch {}
    const initial = [...name.trim()][0]?.toLocaleUpperCase('pt') || 'U';
    mount.innerHTML = `<div class="account-menu"><button class="account-trigger" type="button" aria-expanded="false" aria-label="Abrir perfil">${avatar ? `<img src="${esc(avatar)}" alt="">` : `<span>${esc(initial)}</span>`}<b>${esc(name.split(' ')[0])}</b><span aria-hidden="true">▾</span></button><div class="account-dropdown" hidden><a href="/minha-biblioteca">A minha biblioteca</a><a href="/pages/perfil.html">O meu perfil</a>${role === 'admin' ? '<a href="/admin/">Painel administrativo</a>' : ''}<button type="button" data-account-logout>Sair</button></div></div>`;
    const trigger = mount.querySelector('.account-trigger'), dropdown = mount.querySelector('.account-dropdown');
    trigger.addEventListener('click', () => { const open = dropdown.hidden; dropdown.hidden = !open; trigger.setAttribute('aria-expanded', String(open)); });
    mount.querySelector('[data-account-logout]')?.addEventListener('click', async () => { const { error } = await client.auth.signOut(); if (!error) location.href = '/'; });
  };
  client.auth.getSession().then(({ data }) => data.session ? renderUser(data.session.user) : renderGuest());
  client.auth.onAuthStateChange((_event, session) => session ? renderUser(session.user) : renderGuest());
})();
