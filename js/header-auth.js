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
    mount.innerHTML = `<div class="account-menu"><button class="notification-trigger" type="button" aria-label="Notificações">♧ <span data-notification-count></span></button><div class="notification-panel" data-notification-panel hidden><strong>Notificações</strong><div data-notification-list><small>A carregar…</small></div></div><button class="account-trigger" type="button" aria-expanded="false" aria-label="Abrir perfil">${avatar ? `<img src="${esc(avatar)}" alt="">` : `<span>${esc(initial)}</span>`}<b>${esc(name.split(' ')[0])}</b><span aria-hidden="true">▾</span></button><div class="account-dropdown" hidden><a href="/minha-biblioteca">A minha biblioteca</a><a href="/pages/perfil.html">O meu perfil</a>${role === 'admin' ? '<a href="/admin/">Painel administrativo</a>' : ''}<button type="button" data-account-logout>Sair</button></div></div>`;
    const trigger = mount.querySelector('.account-trigger'), dropdown = mount.querySelector('.account-dropdown');
    trigger.addEventListener('click', () => { const open = dropdown.hidden; dropdown.hidden = !open; trigger.setAttribute('aria-expanded', String(open)); });
    mount.querySelector('[data-account-logout]')?.addEventListener('click', async () => { const { error } = await client.auth.signOut(); if (!error) location.href = '/'; });
    const panel=mount.querySelector('[data-notification-panel]'),triggerNotice=mount.querySelector('.notification-trigger'),list=mount.querySelector('[data-notification-list]'),count=mount.querySelector('[data-notification-count]');
    const refreshNotices=async()=>{const {data,error}=await client.from('notifications').select('id,title,body,type,created_at,user_id').order('created_at',{ascending:false}).limit(20);if(error){list.innerHTML='<small>Não foi possível carregar as notificações.</small>';return;}const items=data||[];const readResult=await client.from('notification_reads').select('notification_id').eq('user_id',user.id);const readIds=new Set((readResult.data||[]).map(x=>x.notification_id));const unread=items.filter(n=>!readIds.has(n.id)).length;count.textContent=unread?String(unread):'';list.innerHTML=items.length?items.map(n=>`<article class="notice-item ${readIds.has(n.id)?'read':'unread'}"><b>${esc(n.title)}</b><p>${esc(n.body)}</p><small>${new Date(n.created_at).toLocaleString('pt-PT')}</small>${!readIds.has(n.id)?`<button type="button" data-notice-read="${n.id}">Marcar como lida</button>`:''}</article>`).join(''):'<small>Não há notificações.</small>';list.querySelectorAll('[data-notice-read]').forEach(btn=>btn.addEventListener('click',async()=>{const {error}=await client.from('notification_reads').upsert({notification_id:btn.dataset.noticeRead,user_id:user.id},{onConflict:'notification_id,user_id'});if(!error)refreshNotices();}));};
    triggerNotice.addEventListener('click',()=>{panel.hidden=!panel.hidden;if(!panel.hidden)refreshNotices();});refreshNotices();
  };
  client.auth.getSession().then(({ data }) => data.session ? renderUser(data.session.user) : renderGuest());
  client.auth.onAuthStateChange((_event, session) => session ? renderUser(session.user) : renderGuest());
})();
