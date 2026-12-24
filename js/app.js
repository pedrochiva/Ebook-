(() => {
  const $ = (selector) => document.querySelector(selector);
  const esc = (value) => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const money = (amount, currency = 'AOA') => {
    const value = Number(amount || 0);
    if (value === 0) return 'Grátis';
    const code = String(currency || 'AOA').toUpperCase();
    try { return new Intl.NumberFormat('pt-PT', {style:'currency', currency:code, maximumFractionDigits:2}).format(value); }
    catch { return `${new Intl.NumberFormat('pt-PT').format(value)} ${esc(code)}`; }
  };
  const colors = ['green','gold','blue','plum','terra'];
  document.querySelectorAll('[data-year]').forEach(el => el.textContent = new Date().getFullYear());
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('/sw.js').catch(error => console.debug('Service worker indisponível:', error));
  const menu = $('#menu'), nav = $('#nav');
  if (menu && nav) menu.addEventListener('click', () => nav.classList.toggle('open'));
  const readerElement = $('#reader');
  $('#minus')?.addEventListener('click', () => { if (window.ebookHubPdfReader) window.ebookHubPdfReader.zoom(-0.15); else if (readerElement) readerElement.style.fontSize = Math.max(14, parseFloat(getComputedStyle(readerElement).fontSize || '17') - 1) + 'px'; });
  $('#plus')?.addEventListener('click', () => { if (window.ebookHubPdfReader) window.ebookHubPdfReader.zoom(0.15); else if (readerElement) readerElement.style.fontSize = (parseFloat(getComputedStyle(readerElement).fontSize || '17') + 1) + 'px'; });
  const needsCatalog = Boolean($('#featured') || $('#book-list') || $('#detail') || $('#reader') || document.querySelector('[data-category-list]') || document.querySelector('[data-personal-library]'));
  const client = window.ebookHubSupabase || (window.supabase && window.EBOOKHUB_SUPABASE_URL && window.EBOOKHUB_SUPABASE_KEY
    ? window.supabase.createClient(window.EBOOKHUB_SUPABASE_URL, window.EBOOKHUB_SUPABASE_KEY)
    : null);
  if (client) window.ebookHubSupabase = client;
  if (client) { try { let visitorId=localStorage.getItem('ebookhub_visitor_id'); if(!visitorId){visitorId=crypto.randomUUID?crypto.randomUUID():`${Date.now()}-${Math.random().toString(36).slice(2)}`;localStorage.setItem('ebookhub_visitor_id',visitorId);} client.from('site_visits').insert({visitor_id:visitorId,page_path:location.pathname}).then(({error})=>{if(error)console.debug('Analytics indisponível:',error.message);}); const online=client.channel('ebookhub-online-global',{config:{presence:{key:visitorId}}});online.subscribe(async status=>{if(status==='SUBSCRIBED')await online.track({visitor_id:visitorId,online_at:new Date().toISOString()});});window.addEventListener('pagehide',()=>{online.untrack();}); } catch(e) { console.debug('Analytics indisponível.',e); } }
  if (!needsCatalog) return;
  let ebooks = [], categories = [];

  function cover(book) {
    const label = esc(book.category || 'EbookHub');
    if (book.coverUrl) return `<div class="cover cover-image"><img src="${esc(book.coverUrl)}" alt="Capa de ${esc(book.title)}" loading="lazy"><small>${label}</small></div>`;
    return `<div class="cover ${esc(book.color || 'green')}"><small>EBOOKHUB · ${label.toUpperCase()}</small><b>${esc(book.title)}</b><small>${esc(book.author)}</small></div>`;
  }
  function priceDisplay(book, compact=true) {
    const prices=(book.prices||[]).filter(p=>Number(p.amount)>0);
    if(!prices.length) return '<span class="tag">Grátis</span>';
    const order=['AOA','BRL','EUR','USD','MZN']; prices.sort((a,b)=>order.indexOf(a.currency)-order.indexOf(b.currency));
    const main=prices[0], others=prices.slice(1);
    return `<div class="price-display ${compact?'compact':''}"><strong class="price-main">${money(main.amount,main.currency)}</strong>${others.length?`<details class="price-more"><summary>Ver outras moedas <span>(${others.length})</span></summary><div class="price-list">${others.map(p=>`<div><span>${({AOA:'Kwanza',BRL:'Real',EUR:'Euro',USD:'Dólar',MZN:'Metical'}[p.currency]||p.currency)}</span><b>${money(p.amount,p.currency)}</b></div>`).join('')}</div></details>`:''}</div>`;
  }
  function card(book) {
    return `<article class="book-card"><a href="${bookUrl(book)}">${cover(book)}</a><div class="book-info"><small>${esc(book.category || 'Sem categoria')}</small><h3><a href="${bookUrl(book)}">${esc(book.title)}</a></h3><p>Por ${esc(book.author)}</p><div class="book-bottom">${priceDisplay(book,true)}<a href="${bookUrl(book)}">Ver →</a></div></div></article>`;
  }
  function bookUrl(book) { return `/ebook/${encodeURIComponent(book.id)}`; }

  // Obtém o ID tanto de rotas amigáveis (/ebook/ID, /leitor/ID)
  // como de páginas tradicionais com query string (?id=ID).
  function getRouteBookId(routeName) {
    const queryId = new URLSearchParams(location.search).get('id');
    if (queryId) return queryId;

    const segments = location.pathname.split('/').filter(Boolean);
    const routeIndex = segments.findIndex(segment =>
      segment.toLowerCase() === routeName.toLowerCase()
    );

    if (routeIndex < 0 || !segments[routeIndex + 1]) return null;

    try {
      return decodeURIComponent(segments[routeIndex + 1]);
    } catch {
      return segments[routeIndex + 1];
    }
  }
  function showEmpty(container, title, description) {
    container.innerHTML = `<div class="empty" style="grid-column:1/-1"><h3>${esc(title)}</h3><p>${esc(description)}</p></div>`;
  }
  function renderCategoryOptions() {
    document.querySelectorAll('select[data-db-categories], #category').forEach(select => {
      const chosen = new URLSearchParams(location.search).get('categoria') || select.value || '';
      select.innerHTML = '<option value="">Todas as categorias</option>' + categories.map(cat => `<option value="${esc(cat.slug)}">${esc(cat.name)}</option>`).join('');
      select.value = chosen;
    });
    document.querySelectorAll('[data-category-list]').forEach(container => {
      if (!categories.length) return showEmpty(container,'Ainda não há categorias','As categorias aparecerão aqui quando forem configuradas.');
      container.innerHTML = categories.map(cat => `<a href="${container.dataset.base || 'pages/biblioteca.html'}?categoria=${encodeURIComponent(cat.slug)}"><span aria-hidden="true">${esc(cat.icon || '▧')}</span><b>${esc(cat.name)}</b><small>${esc(cat.description || 'Explorar ebooks')}</small></a>`).join('');
    });
  }
  function renderBooks() {
    const featured = $('#featured');
    if (featured) {
      if (!ebooks.length) showEmpty(featured,'Ainda não há ebooks publicados','Quando um ebook for publicado e aprovado, aparecerá aqui automaticamente.');
      else featured.innerHTML = ebooks.slice(0,4).map(card).join('');
    }
    const list = $('#book-list');
    if (list) {
      const params = new URLSearchParams(location.search);
      const search = $('#search'), category = $('#category'), kind = $('#kind'), count = $('#count');
      if (search) search.value = params.get('q') || '';
      if (category && params.get('categoria')) category.value = params.get('categoria');
      const render = () => {
        const query = (search?.value || '').trim().toLocaleLowerCase('pt');
        const selectedCategory = category?.value || '';
        const selectedKind = kind?.value || '';
        const items = ebooks.filter(book => {
          const text = [book.title,book.author,book.category,book.description].join(' ').toLocaleLowerCase('pt');
          return (!query || text.includes(query)) && (!selectedCategory || book.key === selectedCategory) && (!selectedKind || (selectedKind === 'free' ? Number(book.price) === 0 : Number(book.price) > 0));
        });
        if (count) count.textContent = `${items.length} ebook(s) encontrado(s)`;
        if (!items.length) showEmpty(list, ebooks.length ? 'Sem resultados' : 'Ainda não há ebooks publicados', ebooks.length ? 'Altere a pesquisa ou os filtros.' : 'Os ebooks só aparecem depois de serem inseridos e publicados no Supabase.');
        else list.innerHTML = items.map(card).join('');
      };
      [search,category,kind].filter(Boolean).forEach(input => input.addEventListener('input',render));
      render();
    }
  }
  async function requestFileAccess(bookId, action) {
    if (!client) throw new Error('A ligação ao Supabase não está disponível.');
    const { data, error } = await client.functions.invoke('ebook-access', { body: { ebook_id: bookId, action } });
    if (error) {
      let message = error.message || 'Não foi possível autorizar o acesso ao ficheiro.';
      try { const body = await error.context?.json?.(); if (body?.error) message = body.error; } catch {}
      throw new Error(message);
    }
    if (!data?.url) throw new Error(data?.error || 'A função não devolveu um link de ficheiro válido.');
    return data;
  }
  function setMessage(el, message, kind='info') {
    if (!el) return;
    el.hidden = !message;
    el.className = `auth-message ${kind}`;
    el.textContent = message || '';
  }
  function renderDetail() {
    const detail = $('#detail');
    if (!detail) return;
    const id = getRouteBookId('ebook');
    const book = ebooks.find(item => item.id === id);
    if (!book) return showEmpty(detail,'Ebook não encontrado','Este ebook pode não existir ou ainda não estar publicado.');
    const free = Number(book.price) <= 0;
    const externalPaid = Number(book.price)>0;
    const readButton = !externalPaid && book.allowOnlineRead ? `<button class="btn" id="detail-read" type="button">Ler online</button>` : '';
    const downloadButton = !externalPaid && book.allowDownload ? `<button class="btn outline" id="detail-download" type="button">Descarregar</button>` : '';
    const saveButton = free ? `<button class="btn outline" id="detail-save" type="button">Guardar na minha biblioteca</button>` : '';
    const externalBuyButton = externalPaid && book.externalCheckoutUrl ? `<a class="btn" href="${esc(book.externalCheckoutUrl)}" target="_blank" rel="noopener noreferrer">Comprar${book.externalPaymentProvider ? ` na ${esc(book.externalPaymentProvider)}` : ' ebook'} ↗</a>` : ''; 
    const access = free
      ? '<p class="notice">Ebook gratuito. A leitura e o download acontecem directamente na EbookHub.</p>'
      : `<p class="notice">Este ebook é pago. O pagamento, a leitura e o descarregamento são realizados na plataforma externa${book.externalPaymentProvider ? ` ${esc(book.externalPaymentProvider)}` : ''}.</p>`;
    detail.innerHTML = `<div class="detail"><div>${cover(book)}</div><div><small>${esc(book.category || 'EBOOKHUB')}</small><h1>${esc(book.title)}</h1><p>${esc(book.description || 'Sem descrição disponível.')}</p><p>Autor: ${esc(book.author)} · Formato: ${esc((book.format || 'PDF').toUpperCase())} · Idioma: ${esc(book.language || 'pt')}</p><div class="detail-price">${priceDisplay(book,false)}</div>${access}<div class="actions">${readButton}${downloadButton}${externalBuyButton}${saveButton}</div><div id="detail-access-message" class="auth-message info" role="status" aria-live="polite" hidden></div><h3>Sobre este ebook</h3><p>${esc(book.description || 'O autor ainda não adicionou uma descrição.')}</p></div></div>`;
    const message = $('#detail-access-message');
    $('#detail-save')?.addEventListener('click', async (event) => {
      const button = event.currentTarget;
      const { data: { session } } = await client.auth.getSession();
      if (!session) { location.href = `/login?next=${encodeURIComponent(location.pathname + location.search)}`; return; }
      button.disabled = true; button.textContent = 'A guardar…';
      try {
        const { error } = await client.from('saved_books').upsert({ user_id: session.user.id, ebook_id: book.id }, { onConflict: 'user_id,ebook_id', ignoreDuplicates: true });
        if (error) throw error;
        setMessage(message, 'Ebook guardado na sua biblioteca pessoal.', 'success'); button.textContent = 'Guardado ✓';
      } catch (error) { setMessage(message, error.message || 'Não foi possível guardar este ebook.', 'error'); button.disabled = false; button.textContent = 'Guardar na minha biblioteca'; }
    });
    $('#detail-read')?.addEventListener('click', async (event) => {
      const button = event.currentTarget; button.disabled = true; button.textContent = 'A verificar acesso…';
      try { await requestFileAccess(book.id, 'read'); location.href = `/leitor/${encodeURIComponent(book.id)}`; }
      catch (error) { setMessage(message, error.message, 'error'); button.disabled = false; button.textContent = 'Ler online'; }
    });
    $('#detail-download')?.addEventListener('click', async (event) => {
      const button = event.currentTarget; button.disabled = true; button.textContent = 'A preparar…';
      try { const result = await requestFileAccess(book.id, 'download'); const link = document.createElement('a'); link.href = result.url; link.rel = 'noopener'; link.download = ''; document.body.appendChild(link); link.click(); link.remove(); setMessage(message, 'O download foi autorizado. Se não começar automaticamente, abra o link do ficheiro novamente.', 'success'); }
      catch (error) { setMessage(message, error.message, 'error'); }
      finally { button.disabled = false; button.textContent = 'Descarregar'; }
    });
  }
  async function renderReader() {
    window.ebookHubPdfReader = null;
    const reader = $('#reader');
    if (!reader) return;
    const id = getRouteBookId('leitor');
    const book = ebooks.find(item => item.id === id);
    const title = $('#reader-title');
    const message = $('#reader-message');
    const downloadButton = $('#reader-download');
    if (!book) {
      if (title) title.textContent = 'Ebook não encontrado';
      setMessage(message, 'Este ebook pode não existir ou já não estar publicado.', 'error');
      reader.innerHTML = '';
      return;
    }
    if (title) title.textContent = book.title;
    if (Number(book.price)>0) {
      setMessage(message, 'Este ebook é pago. Para comprar, ler e descarregar, volte à página do ebook e utilize o botão de compra externa.', 'info');
      reader.innerHTML = '';
      if (downloadButton) downloadButton.hidden = true;
      return;
    }
    if (!book.allowOnlineRead) {
      setMessage(message, 'O administrador não permitiu a leitura online deste ebook.', 'error');
      reader.innerHTML = '';
      return;
    }
    reader.innerHTML = '<div class="reader-status">A validar as permissões e a carregar o ficheiro…</div>';
    if (book.allowDownload && downloadButton) {
      downloadButton.hidden = false;
      downloadButton.onclick = async (event) => {
        const button = event.currentTarget; button.textContent = 'A preparar…'; button.setAttribute('aria-disabled','true');
        try { const result = await requestFileAccess(book.id, 'download'); const a = document.createElement('a'); a.href = result.url; a.rel = 'noopener'; a.download = ''; document.body.appendChild(a); a.click(); a.remove(); }
        catch (error) { setMessage(message, error.message, 'error'); }
        finally { button.textContent = 'Descarregar'; button.removeAttribute('aria-disabled'); }
      };
    }
    try {
      const result = await requestFileAccess(book.id, 'read');
      setMessage(message, 'Acesso autorizado. O link é temporário e expira em 5 minutos.', 'success');
      const format = String(result.format || book.format || 'pdf').toLowerCase();
      if (format === 'epub') {
        if (!window.ePub) await new Promise((resolve, reject) => { const script = document.createElement('script'); script.src = 'https://cdn.jsdelivr.net/npm/epubjs/dist/epub.min.js'; script.onload = resolve; script.onerror = () => reject(new Error('Não foi possível carregar o leitor EPUB. Verifique a ligação à internet.')); document.head.appendChild(script); });
        reader.className = 'reader-epub'; reader.innerHTML = '';
        const publication = window.ePub(result.url);
        const rendition = publication.renderTo(reader, { width: '100%', height: '100%', spread: 'none' });
        await rendition.display();
        const nav = document.createElement('div'); nav.className = 'reader-actions'; nav.innerHTML = '<button type="button" class="btn outline" id="epub-prev">← Página anterior</button><button type="button" class="btn" id="epub-next">Página seguinte →</button>';
        reader.insertAdjacentElement('afterend', nav);
        $('#epub-prev')?.addEventListener('click', () => rendition.prev());
        $('#epub-next')?.addEventListener('click', () => rendition.next());
      } else {
        // PDF.js desenha as páginas dentro do EbookHub; não depende do visualizador
        // PDF do Android nem abre o ficheiro como um download.
        if (!window.pdfjsLib) {
          await new Promise((resolve, reject) => {
            const script = document.createElement('script');
            script.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
            script.onload = resolve;
            script.onerror = () => reject(new Error('Não foi possível carregar o leitor PDF. Verifique a ligação à internet.'));
            document.head.appendChild(script);
          });
        }
        window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
        reader.className = 'reader reader-pdf';
        reader.innerHTML = '<div class="pdf-reader-controls"><button type="button" class="btn outline" id="pdf-prev">← Anterior</button><span id="pdf-page-count">A carregar páginas…</span><button type="button" class="btn outline" id="pdf-next">Seguinte →</button></div><div class="pdf-canvas-wrap"><canvas id="pdf-page" aria-label="Página do ebook"></canvas></div>';
        const pdf = await window.pdfjsLib.getDocument({ url: result.url }).promise;
        let pageNumber = 1;
        let scale = 1.15;
        const canvas = $('#pdf-page');
        const context = canvas.getContext('2d');
        const counter = $('#pdf-page-count');
        let renderTask = null;
        const renderPage = async () => {
          if (renderTask) { try { renderTask.cancel(); await renderTask.promise; } catch {} }
          const page = await pdf.getPage(pageNumber);
          const base = page.getViewport({ scale: 1 });
          const availableWidth = Math.max(260, reader.clientWidth - 32);
          const fitScale = Math.min(availableWidth / base.width, 1.6);
          const viewport = page.getViewport({ scale: fitScale * scale });
          const ratio = Math.min(window.devicePixelRatio || 1, 2);
          canvas.width = Math.floor(viewport.width * ratio);
          canvas.height = Math.floor(viewport.height * ratio);
          canvas.style.width = `${Math.floor(viewport.width)}px`;
          canvas.style.height = `${Math.floor(viewport.height)}px`;
          context.setTransform(ratio, 0, 0, ratio, 0, 0);
          renderTask = page.render({ canvasContext: context, viewport });
          await renderTask.promise;
          counter.textContent = `Página ${pageNumber} de ${pdf.numPages}`;
          $('#pdf-prev').disabled = pageNumber <= 1;
          $('#pdf-next').disabled = pageNumber >= pdf.numPages;
        };
        $('#pdf-prev').addEventListener('click', async () => { if (pageNumber > 1) { pageNumber--; await renderPage(); } });
        $('#pdf-next').addEventListener('click', async () => { if (pageNumber < pdf.numPages) { pageNumber++; await renderPage(); } });
        window.ebookHubPdfReader = {
          zoom: (change) => { scale = Math.max(0.65, Math.min(2.5, scale + change)); renderPage().catch(error => setMessage(message, error.message, 'error')); }
        };
        await renderPage();
        window.addEventListener('resize', () => renderPage().catch(() => {}), { passive: true });
      }
    } catch (error) {
      reader.className = 'reader'; reader.innerHTML = '';
      setMessage(message, error.message || 'Não foi possível abrir o ficheiro.', 'error');
    }
  }
  async function loadPersonalLibrary() {
    const container = $('[data-personal-library]'); if (!container) return;
    const message = $('#personal-library-message');
    if (!client) { showEmpty(container, 'Biblioteca indisponível', 'Não foi possível ligar ao Supabase.'); return; }
    const { data: { session } } = await client.auth.getSession();
    if (!session) { container.innerHTML = '<div class="empty"><h3>Entre para aceder à sua biblioteca</h3><p>Os seus ebooks guardados e as compras confirmadas aparecem aqui.</p><a class="btn" href="/login?next=%2Fminha-biblioteca">Entrar</a></div>'; return; }
    container.innerHTML = '<p class="muted">A carregar os seus ebooks…</p>';
    try {
      const [saved, bought] = await Promise.all([
        client.from('saved_books').select('ebook_id,saved_at,ebooks(id,title,slug,description,cover_path,file_format,price,currency,allow_online_read,allow_download,status,profiles(display_name))').order('saved_at',{ascending:false}),
        client.from('purchases').select('ebook_id,purchased_at,ebooks(id,title,slug,description,cover_path,file_format,price,currency,allow_online_read,allow_download,status,profiles(display_name))').eq('status','paid').order('purchased_at',{ascending:false})
      ]);
      if (saved.error) throw saved.error; if (bought.error) throw bought.error;
      const map = new Map();
      [...(saved.data||[]), ...(bought.data||[])].forEach(row => { const book = row.ebooks; if (book && book.status === 'published') map.set(book.id, book); });
      const books = [...map.values()];
      if (!books.length) { showEmpty(container, 'A sua biblioteca ainda está vazia', 'Guarde ebooks gratuitos ou consulte aqui as compras confirmadas.'); return; }
      container.innerHTML = `<div class="books">${books.map((b,i) => { const coverUrl=b.cover_path?client.storage.from('ebook-covers').getPublicUrl(b.cover_path).data.publicUrl:''; const cat = 'A minha biblioteca'; const coverHtml=coverUrl?`<div class="cover cover-image"><img src="${esc(coverUrl)}" alt="Capa de ${esc(b.title)}"><small>${cat}</small></div>`:`<div class="cover ${colors[i%colors.length]}"><small>EBOOKHUB</small><b>${esc(b.title)}</b><small>${esc(b.profiles?.display_name||'Autor EbookHub')}</small></div>`; return `<article class="book-card"><a href="${bookUrl({id:b.id})}">${coverHtml}</a><div class="book-info"><small>${Number(b.price)===0?'Guardado':'Compra confirmada'}</small><h3><a href="${bookUrl({id:b.id})}">${esc(b.title)}</a></h3><p>Por ${esc(b.profiles?.display_name||'Autor EbookHub')}</p><div class="book-bottom"><span>${money(b.price,b.currency)}</span><a href="${bookUrl({id:b.id})}">Abrir →</a></div></div></article>`; }).join('')}</div>`;
    } catch (error) { setMessage(message, error.message || 'Não foi possível carregar a biblioteca.', 'error'); showEmpty(container, 'Erro ao carregar', 'Actualize a página e tente novamente.'); }
  }
  async function loadCatalog() {
    if (!client) {
      document.querySelectorAll('#featured,#book-list,#detail,#reader').forEach(el => showEmpty(el,'Ligação ao catálogo indisponível','Verifique a ligação à internet e a configuração pública do Supabase.'));
      return;
    }
    document.querySelectorAll('#featured,#book-list').forEach(el => { el.innerHTML = '<p class="muted">A carregar ebooks…</p>'; });
    try {
      const [categoryResult, ebookResult] = await Promise.all([
        client.from('categories').select('id,name,slug,description').order('name'),
        client.from('ebooks').select('id,title,slug,description,cover_path,file_format,language,price,currency,status,allow_online_read,allow_download,external_checkout_url,external_payment_provider,created_at,category_id,categories(name,slug),profiles(display_name),ebook_prices(currency,amount,checkout_url,payment_provider)').eq('status','published').order('published_at',{ascending:false,nullsFirst:false}).order('created_at',{ascending:false})
      ]);
      if (categoryResult.error) throw new Error(`Categorias: ${categoryResult.error.message}`);
      if (ebookResult.error) throw new Error(`Ebooks: ${ebookResult.error.message}`);
      categories = categoryResult.data || [];
      ebooks = (ebookResult.data || []).map((row,index) => {
        const category = row.categories || null;
        let coverUrl = '';
        if (row.cover_path) {
          const { data } = client.storage.from('ebook-covers').getPublicUrl(row.cover_path);
          coverUrl = data?.publicUrl || '';
        }
        return { id:row.id,title:row.title,slug:row.slug,description:row.description || '',author:row.profiles?.display_name || 'Autor EbookHub',category:category?.name || 'Sem categoria',key:category?.slug || '',price:Number(row.price || 0),currency:row.currency || 'AOA',format:row.file_format || 'PDF',language:row.language || 'pt',coverUrl,color:colors[index % colors.length],allowOnlineRead:!!row.allow_online_read,allowDownload:!!row.allow_download,externalCheckoutUrl:row.external_checkout_url||'',externalPaymentProvider:row.external_payment_provider||'',prices:row.ebook_prices||[] };
      });
      renderCategoryOptions();
      renderBooks();
      renderDetail();
      renderReader();
    } catch (error) {
      console.error('Erro ao carregar catálogo EbookHub:',error);
      document.querySelectorAll('#featured,#book-list,#detail,#reader').forEach(el => showEmpty(el,'Não foi possível carregar o catálogo',error.message || 'Verifique as permissões RLS e a ligação ao Supabase.'));
      const count = $('#count'); if (count) count.textContent = 'Erro ao consultar o catálogo';
    }
  }
  if ($('#featured') || $('#book-list') || $('#detail') || $('#reader') || document.querySelector('[data-category-list]')) loadCatalog();
  if (document.querySelector('[data-personal-library]')) loadPersonalLibrary();
})();
