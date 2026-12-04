(() => {
 const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
 const msg=$('#admin-message'),guard=$('#admin-guard'),app=$('#admin-app'); let client,user,profile,categories=[],authors=[],ebooks=[];
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const say=(text,error=false)=>{msg.textContent=text;msg.className='admin-message'+(error?' error':'');msg.hidden=false;window.scrollTo({top:0,behavior:'smooth'});};
 const hideMsg=()=>{msg.hidden=true;};
 const fmtPrice=(price,currency)=>`${Number(price||0).toLocaleString('pt-PT',{maximumFractionDigits:2})} ${currency||'AOA'}`;
 const slugify=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
 const statusLabel=s=>({draft:'Rascunho',pending:'Pendente',published:'Publicado',archived:'Arquivado',paid:'Pago',failed:'Falhou',refunded:'Reembolsado',approved:'Aprovado',rejected:'Rejeitado'}[s]||s||'—');
 async function must(ok,error){if(error)throw error;return ok;}
 function renderLogin(showSwitch=false){
  guard.classList.remove('admin-hidden'); app.classList.add('admin-hidden');
  guard.classList.add('admin-panel','admin-login');
  guard.innerHTML='<h2>Entrar no painel de administração</h2><p class="muted">Inicie sessão com o email e a palavra-passe da sua conta de administrador.</p><form id="admin-login-form" class="admin-form"><label class="wide">Email<input name="email" type="email" autocomplete="username" required placeholder="admin@exemplo.com"></label><label class="wide">Palavra-passe<input name="password" type="password" autocomplete="current-password" required placeholder="A sua palavra-passe"></label><div class="wide"><button class="admin-btn" type="submit">Entrar</button></div></form><p class="admin-note">Apenas contas cujo papel no Supabase seja <strong>admin</strong> podem aceder ao painel.</p>'+(showSwitch?'<button type="button" class="admin-btn secondary" id="admin-switch-account">Sair da conta actual e usar outra</button>':'')+'<p><a href="../pages/login.html?next=%2Fadmin%2Findex.html">Abrir também a página normal de login</a></p>';
  const form=$('#admin-login-form'); form?.addEventListener('submit',async e=>{e.preventDefault();const button=form.querySelector('[type=submit]');button.disabled=true;button.textContent='A entrar…';hideMsg();try{const fd=new FormData(form);const {error:loginError}=await client.auth.signInWithPassword({email:String(fd.get('email')).trim(),password:String(fd.get('password'))});if(loginError)throw loginError;location.reload();}catch(err){say(err.message||'Não foi possível iniciar sessão.',true);button.disabled=false;button.textContent='Entrar';}});
  $('#admin-switch-account')?.addEventListener('click',async()=>{const b=$('#admin-switch-account');b.disabled=true;const {error}=await client.auth.signOut();if(error){say(error.message,true);b.disabled=false;return;}location.reload();});
 }
 async function init(){
  if(!window.supabase||!window.EBOOKHUB_SUPABASE_URL||!window.EBOOKHUB_SUPABASE_KEY){guard.innerHTML='<h2>Ligação indisponível</h2><p>Verifique a internet e a configuração do Supabase.</p>';return;}
  client=window.supabase.createClient(window.EBOOKHUB_SUPABASE_URL,window.EBOOKHUB_SUPABASE_KEY);
  const {data:{session},error}=await client.auth.getSession(); if(error)throw error;
  if(!session){renderLogin(false);return;}
  user=session.user;
  const {data:p,error:pe}=await client.from('profiles').select('id,display_name,role').eq('id',user.id).maybeSingle(); if(pe)throw pe;
  profile=p;
  if(!profile||profile.role!=='admin'){renderLogin(true);say('A conta actualmente ligada não tem permissões de administrador. Entre com uma conta admin.',true);return;}
  guard.classList.add('admin-hidden');app.classList.remove('admin-hidden');
  const section=$('[data-admin-section]')?.dataset.adminSection; $$('[data-nav]').forEach(a=>a.classList.toggle('active',(a.dataset.nav===section || (section==='overview' && a.dataset.nav==='stats' && location.hash==='#estatisticas'))));
  const logout=$('[data-admin-logout]');logout?.addEventListener('click',async()=>{logout.disabled=true;await client.auth.signOut();location.href='index.html';});
  $$('[data-refresh]').forEach(b=>b.addEventListener('click',()=>loadCurrent().catch(e=>say(e.message,true))));
  bindForms(); await loadCurrent();
 }
 function bindForms(){
  const cf=$('#category-form'); if(cf){$('[data-category-reset]').addEventListener('click',()=>resetCategory()); cf.addEventListener('submit',saveCategory); $('#categories-table').addEventListener('click',categoryAction); cf.elements.name.addEventListener('input',()=>{if(!cf.elements.id.value)cf.elements.slug.value=slugify(cf.elements.name.value)});}
  const ef=$('#ebook-form'); if(ef){$('[data-ebook-reset]').addEventListener('click',()=>resetEbook()); ef.addEventListener('submit',saveEbook); $('#ebooks-table').addEventListener('click',ebookAction); ef.elements.title.addEventListener('input',()=>{if(!ef.elements.id.value)ef.elements.slug.value=slugify(ef.elements.title.value)});}
  if($('#applications-table'))$('#applications-table').addEventListener('click',authorAction);
 }
 async function loadCurrent(){hideMsg(); const s=$('[data-admin-section]')?.dataset.adminSection;
  if(s==='overview')return loadOverview(); if(s==='categories')return loadCategories();if(s==='ebooks')return loadEbooks();if(s==='authors')return loadAuthors();if(s==='purchases')return loadPurchases();
 }
 async function loadOverview(){
  const countQuery=(table,filter)=>{let q=client.from(table).select('id',{count:'exact',head:true});if(filter)q=filter(q);return q;};
  const queries=await Promise.all([
   countQuery('ebooks'),
   countQuery('ebooks',q=>q.eq('status','published')),
   countQuery('categories'),
   countQuery('profiles',q=>q.eq('role','author')),
   countQuery('author_applications',q=>q.eq('status','pending')),
   countQuery('purchases'),
   countQuery('profiles'),
   countQuery('purchases',q=>q.eq('status','paid'))
  ]);
  for(const q of queries)if(q.error)throw q.error;
  const ids=['stat-ebooks','stat-published','stat-categories','stat-authors','stat-pending','stat-purchases','stat-users','stat-paid'];
  queries.forEach((q,i)=>{const el=$('#'+ids[i]);if(el)el.textContent=String(q.count??0);});

  // Percorre todas as compras pagas para não limitar a receita aos primeiros 1.000 registos.
  const paid=[]; let offset=0, batch;
  do{
   const q=await client.from('purchases').select('amount,currency').eq('status','paid').order('created_at',{ascending:true}).range(offset,offset+999);
   if(q.error)throw q.error;
   batch=q.data||[];paid.push(...batch);offset+=batch.length;
  }while(batch.length===1000);
  const totals={};
  paid.forEach(x=>{const c=String(x.currency||'AOA').toUpperCase();totals[c]=(totals[c]||0)+Number(x.amount||0);});
  $('#stat-revenue').textContent=Object.entries(totals).length
   ?Object.entries(totals).map(([c,v])=>`${v.toLocaleString('pt-PT',{maximumFractionDigits:2})} ${c}`).join(' · ')
   :'0 AOA';
 }
 async function loadCategories(){const {data,error}=await client.from('categories').select('*').order('name');if(error)throw error;categories=data||[];$('#categories-table').innerHTML=categories.length?`<div class="admin-table-wrap"><table class="admin-table"><thead><tr><th>Nome</th><th>Slug</th><th>Descrição</th><th>Acções</th></tr></thead><tbody>${categories.map(c=>`<tr><td>${esc(c.name)}</td><td>${esc(c.slug)}</td><td>${esc(c.description||'—')}</td><td><div class="admin-actions"><button class="admin-btn secondary" data-edit-category="${c.id}">Editar</button><button class="admin-btn danger" data-delete-category="${c.id}">Apagar</button></div></td></tr>`).join('')}</tbody></table></div>`:'<div class="empty">Ainda não existem categorias.</div>';}
 function resetCategory(){const f=$('#category-form');f.reset();f.elements.id.value='';$('#category-form-title').textContent='Nova categoria';}
 async function saveCategory(e){e.preventDefault();hideMsg();const f=e.currentTarget,d=new FormData(f),id=d.get('id');const row={name:String(d.get('name')).trim(),slug:slugify(d.get('slug'))||slugify(d.get('name')),description:String(d.get('description')||'').trim()};if(!row.name||!row.slug)return say('Preencha o nome e o slug.',true);const b=f.querySelector('[type=submit]');b.disabled=true;try{const q=id?await client.from('categories').update(row).eq('id',id):await client.from('categories').insert(row);if(q.error)throw q.error;resetCategory();await loadCategories();say('Categoria guardada com sucesso.');}catch(err){say(err.message,true)}finally{b.disabled=false}}
 async function categoryAction(e){const edit=e.target.closest('[data-edit-category]');if(edit){const c=categories.find(x=>x.id===edit.dataset.editCategory);if(!c)return;const f=$('#category-form');for(const k of ['id','name','slug','description'])f.elements[k].value=c[k]||'';$('#category-form-title').textContent='Editar categoria';f.scrollIntoView({behavior:'smooth'});return;}const del=e.target.closest('[data-delete-category]');if(del&&confirm('Apagar esta categoria? Se estiver associada a ebooks, a base de dados pode impedir a eliminação.')){const {error}=await client.from('categories').delete().eq('id',del.dataset.deleteCategory);if(error)say('Não foi possível apagar: '+error.message,true);else{say('Categoria apagada.');await loadCategories();}}}
 async function loadEbooks(){
  const [eq,cq,pq]=await Promise.all([client.from('ebooks').select('*, categories(name), profiles!ebooks_author_id_fkey(display_name)').order('created_at',{ascending:false}),client.from('categories').select('id,name').order('name'),client.from('profiles').select('id,display_name,role').in('role',['author','admin']).order('display_name')]);for(const q of [eq,cq,pq])if(q.error)throw q.error;ebooks=eq.data||[];categories=cq.data||[];authors=pq.data||[];
  const cs=$('#ebook-category'),selected=cs.value;cs.innerHTML='<option value="">Sem categoria</option>'+categories.map(c=>`<option value="${c.id}">${esc(c.name)}</option>`).join('');if(selected)cs.value=selected;
  const as=$('#ebook-author'),old=as.value;as.innerHTML=authors.map(a=>`<option value="${a.id}">${esc(a.display_name||'Autor sem nome')} · ${esc(a.role)}</option>`).join('');if(authors.some(a=>a.id===old))as.value=old;else if(authors.some(a=>a.id===user.id))as.value=user.id;
  $('#ebooks-table').innerHTML=ebooks.length?`<div class="admin-table-wrap"><table class="admin-table"><thead><tr><th>Título</th><th>Autor</th><th>Categoria</th><th>Preço</th><th>Estado</th><th>Acções</th></tr></thead><tbody>${ebooks.map(b=>`<tr><td><strong>${esc(b.title)}</strong><br><small>${esc(b.file_format||'')}</small></td><td>${esc(b.profiles?.display_name||'—')}</td><td>${esc(b.categories?.name||'—')}</td><td>${fmtPrice(b.price,b.currency)}</td><td><span class="status-pill ${esc(b.status)}">${statusLabel(b.status)}</span></td><td><div class="admin-actions"><button class="admin-btn secondary" data-edit-ebook="${b.id}">Editar</button>${b.status!=='published'?`<button class="admin-btn" data-publish-ebook="${b.id}">Publicar</button>`:`<button class="admin-btn secondary" data-unpublish-ebook="${b.id}">Rascunho</button>`}</div></td></tr>`).join('')}</tbody></table></div>`:'<div class="empty">Ainda não existem ebooks. Utilize o formulário acima para adicionar o primeiro.</div>';
 }
 function resetEbook(){const f=$('#ebook-form');f.reset();f.elements.id.value='';f.elements.price.value='0';f.elements.status.value='draft';f.elements.allow_online_read.value='true';f.elements.allow_download.value='false';$('#ebook-form-title').textContent='Adicionar ebook';if(user)f.elements.author_id.value=user.id;}
 async function saveEbook(e){e.preventDefault();hideMsg();const f=e.currentTarget,d=new FormData(f),id=d.get('id'),b=f.querySelector('[type=submit]');b.disabled=true;b.textContent='A guardar…';try{
  let current=ebooks.find(x=>x.id===id)||{};const safeName=file=>file.name.normalize('NFKD').replace(/[^a-zA-Z0-9._-]+/g,'_').slice(-100);
  let cover_path=current.cover_path||null,file_path=current.file_path||null;
  const cover=d.get('cover'),file=d.get('ebook_file');
  if(cover&&cover.size){if(cover.size>5*1024*1024)throw new Error('A capa ultrapassa 5 MB.');if(!['image/jpeg','image/png','image/webp'].includes(cover.type))throw new Error('A capa deve ser JPG, PNG ou WebP.');cover_path=`${user.id}/${Date.now()}-${safeName(cover)}`;const up=await client.storage.from('ebook-covers').upload(cover_path,cover,{contentType:cover.type,upsert:false});if(up.error)throw up.error;}
  if(file&&file.size){if(file.size>50*1024*1024)throw new Error('O ebook ultrapassa 50 MB.');const format=String(d.get('file_format'));if((format==='pdf'&&file.type!=='application/pdf')||(format==='epub'&&!(/epub/i.test(file.type)||/\.epub$/i.test(file.name))))throw new Error('O ficheiro não corresponde ao formato escolhido.');file_path=`${user.id}/${Date.now()}-${safeName(file)}`;const up=await client.storage.from('ebook-files').upload(file_path,file,{contentType:file.type||'application/octet-stream',upsert:false});if(up.error)throw up.error;}
  const status=String(d.get('status'));const row={title:String(d.get('title')).trim(),slug:slugify(d.get('slug'))||slugify(d.get('title')),category_id:d.get('category_id')||null,author_id:d.get('author_id'),language:String(d.get('language')||'pt'),file_format:String(d.get('file_format')||'pdf'),price:Number(d.get('price')||0),currency:String(d.get('currency')||'AOA'),status,description:String(d.get('description')||'').trim()||null,cover_path,file_path,allow_online_read:d.get('allow_online_read')==='true',allow_download:d.get('allow_download')==='true',published_at:status==='published'?(current.published_at||new Date().toISOString()):null};
  if(!row.title||!row.slug||!row.author_id)throw new Error('Título, slug e autor são obrigatórios.');if(row.price<0||!Number.isFinite(row.price))throw new Error('Preço inválido.');if(status==='published'&&!file_path)throw new Error('Para publicar, carregue primeiro o ficheiro PDF/EPUB.');
  const q=id?await client.from('ebooks').update(row).eq('id',id):await client.from('ebooks').insert(row);if(q.error)throw q.error;resetEbook();await loadEbooks();say('Ebook guardado com sucesso.');
 }catch(err){say(err.message||'Não foi possível guardar o ebook.',true)}finally{b.disabled=false;b.textContent='Guardar ebook';}}
 async function ebookAction(e){const edit=e.target.closest('[data-edit-ebook]');if(edit){const x=ebooks.find(b=>b.id===edit.dataset.editEbook);if(!x)return;const f=$('#ebook-form');for(const k of ['id','title','slug','category_id','author_id','language','file_format','price','currency','status','allow_online_read','allow_download','description'])if(f.elements[k])f.elements[k].value=x[k]??'';$('#ebook-form-title').textContent='Editar ebook';f.scrollIntoView({behavior:'smooth'});return;}const pub=e.target.closest('[data-publish-ebook]');const draft=e.target.closest('[data-unpublish-ebook]');const target=pub||draft;if(target){const x=ebooks.find(b=>b.id===target.dataset.publishEbook||b.id===target.dataset.unpublishEbook);if(!x)return;if(pub&&!x.file_path)return say('Este ebook ainda não tem ficheiro. Edite-o e carregue o PDF/EPUB antes de publicar.',true);const status=pub?'published':'draft';const {error}=await client.from('ebooks').update({status,published_at:status==='published'?(x.published_at||new Date().toISOString()):null}).eq('id',x.id);if(error)say(error.message,true);else{say(status==='published'?'Ebook publicado.':'Ebook movido para rascunho.');await loadEbooks();}}}
 async function loadAuthors(){const [ar,pr]=await Promise.all([client.from('author_applications').select('*').order('created_at',{ascending:false}),client.from('profiles').select('id,display_name,role,created_at').order('created_at',{ascending:false})]);for(const q of [ar,pr])if(q.error)throw q.error;const apps=ar.data||[];const allProfiles=pr.data||[];authors=allProfiles.filter(p=>p.role==='author');
  $('#applications-table').innerHTML=apps.length?`<div class="admin-table-wrap"><table class="admin-table"><thead><tr><th>Utilizador</th><th>Mensagem</th><th>Data</th><th>Estado</th><th>Acções</th></tr></thead><tbody>${apps.map(a=>{const p=allProfiles.find(x=>x.id===a.user_id);return `<tr><td>${esc(p?.display_name||'Utilizador')}<br><small>${esc(a.user_id)}</small></td><td>${esc(a.message||'—')}</td><td>${new Date(a.created_at).toLocaleDateString('pt-PT')}</td><td><span class="status-pill ${esc(a.status)}">${statusLabel(a.status)}</span></td><td><div class="admin-actions">${a.status!=='approved'?`<button class="admin-btn" data-approve-author="${a.id}" data-user-id="${a.user_id}">Aprovar</button>`:''}${a.status!=='rejected'?`<button class="admin-btn danger" data-reject-author="${a.id}">Rejeitar</button>`:''}</div></td></tr>`}).join('')}</tbody></table></div>`:'<div class="empty">Não existem pedidos de autor.</div>';
  $('#authors-table').innerHTML=authors.length?`<div class="admin-table-wrap"><table class="admin-table"><thead><tr><th>Nome</th><th>ID da conta</th><th>Permissão</th></tr></thead><tbody>${authors.map(a=>`<tr><td>${esc(a.display_name||'Autor sem nome')}</td><td><small>${esc(a.id)}</small></td><td><span class="status-pill">Autor</span></td></tr>`).join('')}</tbody></table></div>`:'<div class="empty">Ainda não há autores aprovados.</div>';
 }
 async function authorAction(e){const approve=e.target.closest('[data-approve-author]'),reject=e.target.closest('[data-reject-author]');if(approve){if(!confirm('Aprovar este pedido e conceder permissões de autor?'))return;const id=approve.dataset.userId,appId=approve.dataset.approveAuthor;const up=await client.from('profiles').update({role:'author'}).eq('id',id);if(up.error)return say(up.error.message,true);const ap=await client.from('author_applications').update({status:'approved',reviewed_at:new Date().toISOString()}).eq('id',appId);if(ap.error)return say(ap.error.message,true);say('Pedido aprovado. O utilizador recebeu permissões de autor.');await loadAuthors();}else if(reject){if(!confirm('Rejeitar este pedido?'))return;const {error}=await client.from('author_applications').update({status:'rejected',reviewed_at:new Date().toISOString()}).eq('id',reject.dataset.rejectAuthor);if(error)say(error.message,true);else{say('Pedido rejeitado.');await loadAuthors();}}}
 async function loadPurchases(){const {data,error}=await client.from('purchases').select('id,user_id,ebook_id,amount,currency,status,created_at,payment_provider').order('created_at',{ascending:false}).limit(200);if(error)throw error;const rows=data||[];$('#purchases-table').innerHTML=rows.length?`<div class="admin-table-wrap"><table class="admin-table"><thead><tr><th>Data</th><th>Utilizador</th><th>Ebook ID</th><th>Valor</th><th>Estado</th><th>Prestador</th></tr></thead><tbody>${rows.map(x=>`<tr><td>${new Date(x.created_at).toLocaleString('pt-PT')}</td><td><small>${esc(x.user_id)}</small></td><td><small>${esc(x.ebook_id)}</small></td><td>${fmtPrice(x.amount,x.currency)}</td><td><span class="status-pill ${esc(x.status)}">${statusLabel(x.status)}</span></td><td>${esc(x.payment_provider||'—')}</td></tr>`).join('')}</tbody></table></div>`:'<div class="empty">Ainda não existem registos de compra.</div>';}
 init().catch(e=>{guard.classList.remove('admin-hidden');guard.innerHTML='<h2>Não foi possível carregar o painel</h2><p>'+esc(e.message||'Erro inesperado')+'</p><p>Confirme as permissões no Supabase e actualize a página.</p>';});
})();