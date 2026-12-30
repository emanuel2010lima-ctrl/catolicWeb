(() => {
  const prayer = 'Criador inefável, que, em meio aos tesouros de Vossa Sabedoria, elegestes três hierarquias de anjos e as dispusestes em uma ordem admirável acima dos Céus, que dispusestes com tanta beleza as partes do universo; Vós, a quem chamamos a verdadeira Fonte de Luz e de Sabedoria, e o Princípio supereminente, dignai-vos derramar sobre as trevas de minha inteligência um raio de Vossa clareza. Afastai para longe de mim a dupla obscuridade na qual nasci: o pecado e a ignorância.\n\nVós, que tornais eloquente a língua das criancinhas, modelai minha palavra e derramai nos meus lábios a graça de Vossa bênção. Dai-me a penetração da inteligência, a faculdade de lembrar-me, o método e a facilidade do estudo, a profundidade na interpretação e uma graça abundante de expressão. Fortificai meu estudo, dirigi o seu curso, aperfeiçoai o seu fim, Vós que sois verdadeiro Deus e verdadeiro homem, e que viveis nos séculos dos séculos. Amém.';
  const isPrayerOnlyPage = location.pathname.replace(/\/$/, '').endsWith('/rotina.html');

  if (isPrayerOnlyPage) {
    if (document.body.dataset.studyPrayerReady) return;
    document.body.dataset.studyPrayerReady = 'true';

    const style = document.createElement('style');
    style.textContent = `
      #study-toggle{position:fixed;right:22px;bottom:92px;z-index:2147483000;display:grid;place-items:center;width:56px;height:56px;border:2px solid var(--site-gold,#efc200);border-radius:50%;background:var(--surface,var(--site-surface,#171717));color:var(--site-gold,#efc200);box-shadow:0 8px 28px #0009;cursor:pointer;transition:transform .2s,box-shadow .2s}
      #study-toggle svg{width:26px;height:26px;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;fill:none}
      #study-toggle:hover{transform:translateY(-3px);box-shadow:0 12px 32px #0009}
      #study-toggle:focus-visible,#study-prayer button:focus-visible{outline:3px solid color-mix(in srgb,var(--site-gold,#efc200) 55%,white);outline-offset:3px}
      #study-prayer{position:fixed;inset:0;z-index:2147483001;display:grid;place-items:center;padding:18px;background:#0009}
      #study-prayer[hidden]{display:none}
      #study-prayer-card{box-sizing:border-box;width:min(650px,100%);max-height:85vh;overflow:auto;padding:24px;border:1px solid color-mix(in srgb,var(--site-gold,#efc200) 35%,transparent);border-radius:16px;background:var(--surface,var(--site-surface,#171717));color:var(--fg,#f5f5f5);box-shadow:0 12px 48px #0008;font:16px/1.7 Georgia,serif}
      #study-prayer-card h2{margin:0 0 12px;font:600 22px/1.3 system-ui,sans-serif}
      #study-prayer-card p{white-space:pre-line}
      #study-prayer button{border:1px solid var(--site-gold,#efc200);border-radius:10px;padding:9px 14px;background:var(--site-gold,#efc200);color:#171717;font:600 13px system-ui,sans-serif;cursor:pointer}
      @media(max-width:640px){#study-toggle{right:14px;bottom:86px}}
    `;
    document.head.append(style);

    const toggle = document.createElement('button');
    toggle.id = 'study-toggle';
    toggle.type = 'button';
    toggle.title = 'Abrir oração de Santo Tomás de Aquino';
    toggle.setAttribute('aria-label', toggle.title);
    toggle.setAttribute('aria-haspopup', 'dialog');
    toggle.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6.2C9.7 4.5 6.4 4.1 3 5.2v13.1c3.5-1.1 6.7-.7 9 1.1 2.3-1.8 5.5-2.2 9-1.1V5.2c-3.4-1.1-6.7-.7-9 1z"/><path d="M12 6.5v12.7M6.5 8.4c1.3-.1 2.5.1 3.5.6m8-0.6c-1.3-.1-2.5.1-3.5.6M6.5 11.8c1.3-.1 2.5.1 3.5.6m8-0.6c-1.3-.1-2.5.1-3.5.6"/></svg>';

    const prayerModal = document.createElement('div');
    prayerModal.id = 'study-prayer';
    prayerModal.hidden = true;
    prayerModal.innerHTML = '<section id="study-prayer-card" role="dialog" aria-modal="true" aria-labelledby="study-prayer-title"><h2 id="study-prayer-title">Oração de Santo Tomás de Aquino para antes dos estudos</h2><p></p><button type="button" id="study-prayer-close">Começar a estudar</button></section>';
    prayerModal.querySelector('p').textContent = prayer;
    const appScreen = document.getElementById('app-screen');
    (appScreen || document.body).append(toggle, prayerModal);

    const closeButton = prayerModal.querySelector('#study-prayer-close');
    const closePrayer = () => {
      prayerModal.hidden = true;
      toggle.focus();
    };
    toggle.addEventListener('click', () => {
      prayerModal.hidden = false;
      closeButton.focus();
    });
    closeButton.addEventListener('click', closePrayer);
    prayerModal.addEventListener('click', event => {
      if (event.target === prayerModal) closePrayer();
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !prayerModal.hidden) closePrayer();
    });
    return;
  }

  const client = window.catolicWebSupabase;
  if (!client || document.body.dataset.studyModeReady) return;
  document.body.dataset.studyModeReady = 'true';

  const style = document.createElement('style');
  style.textContent = `
    #study-toggle{position:fixed;right:22px;bottom:22px;z-index:2147483000;display:grid;place-items:center;width:56px;height:56px;border:1px solid color-mix(in srgb,var(--accent) 78%,#fff);border-radius:50%;background:var(--surface);color:var(--accent);box-shadow:0 8px 28px var(--shadow);cursor:pointer;transition:transform .2s,box-shadow .2s,background .2s}
    #study-toggle svg{width:26px;height:26px;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;fill:none}
    #study-toggle:hover{transform:translateY(-3px);box-shadow:0 12px 32px var(--shadow)}
    #study-toggle:focus-visible,#study-panel button:focus-visible,#study-highlight-menu button:focus-visible{outline:3px solid color-mix(in srgb,var(--accent) 45%,white);outline-offset:3px}
    #study-panel,#study-highlight-menu{box-sizing:border-box;color:var(--fg);background:var(--surface);border:1px solid var(--border);border-top:3px solid var(--accent);border-radius:18px;box-shadow:0 16px 48px var(--shadow);font:14px/1.55 system-ui}
    #study-panel{position:fixed;right:22px;bottom:90px;z-index:2147483000;width:min(370px,calc(100vw - 28px));padding:20px}
    #study-panel[hidden],#study-prayer[hidden],#study-highlight-menu[hidden],#study-note-composer[hidden],#study-highlight-form[hidden]{display:none}
    #study-panel strong{font:600 19px Georgia,serif}#study-panel p{margin:8px 0;color:var(--fg-muted)}
    #study-selection-preview{max-height:86px;overflow:auto;margin:14px 0;padding:10px 12px;border-left:3px solid var(--accent);border-radius:4px 10px 10px 4px;background:var(--surface-2);color:var(--fg-muted);font:italic 13px/1.45 Georgia,serif}
    .study-actions{display:flex;flex-wrap:wrap;gap:8px}#study-panel button,#study-prayer button,#study-highlight-menu button{border:1px solid var(--accent);border-radius:10px;padding:9px 12px;background:var(--accent);color:var(--on-accent);font:600 13px system-ui;cursor:pointer}
    #study-panel button.secondary,#study-highlight-menu button.secondary{background:transparent;color:var(--accent)}
    .study-login-link{display:inline-flex;align-items:center;justify-content:center;margin-top:6px;padding:8px 12px;border-radius:9px;background:var(--accent);color:var(--on-accent)!important;font:600 13px system-ui;text-decoration:none}
    .study-login-link:hover{filter:brightness(1.12);text-decoration:none}
    #study-note-composer,#study-highlight-form{display:grid;gap:9px;margin-top:14px;padding-top:14px;border-top:1px solid var(--border)}
    #study-panel input,#study-panel textarea,#study-highlight-menu input,#study-highlight-menu textarea{box-sizing:border-box;width:100%;border:1px solid var(--input-border);border-radius:10px;padding:10px 12px;background:var(--input-bg);color:var(--fg);font:14px/1.5 system-ui}
    #study-panel textarea,#study-highlight-menu textarea{min-height:90px;resize:vertical}#study-status,#study-highlight-status{min-height:1.3em;font-size:12px}
    #study-prayer{position:fixed;inset:0;z-index:2147483001;display:grid;place-items:center;padding:18px;background:#0008}
    #study-prayer-card{box-sizing:border-box;width:min(650px,100%);max-height:85vh;overflow:auto;padding:24px;border-radius:16px;background:var(--surface);color:var(--fg);box-shadow:0 12px 48px #0005;font:16px/1.7 Georgia,serif}
    #study-prayer-card h2{font:600 22px/1.3 system-ui;margin:0 0 12px}#study-prayer-card p{white-space:pre-line}
    #study-highlight-menu{position:fixed;z-index:2147483002;width:min(320px,calc(100vw - 24px));padding:14px}
    #study-highlight-quote{max-height:180px;overflow:auto;margin:0;padding:12px;border-left:3px solid var(--accent);border-radius:4px 10px 10px 4px;background:var(--surface-2);font:italic 15px/1.6 Georgia,serif;white-space:pre-wrap}
    #study-highlight-menu h3{margin:0 0 7px;font:600 12px/1.4 system-ui;letter-spacing:.04em;text-transform:uppercase;color:var(--fg-muted)}
    #study-highlight-reflection{max-height:180px;overflow:auto;margin:8px 0 14px;color:var(--fg);white-space:pre-wrap;overflow-wrap:anywhere}
    #study-highlight-reflection.is-empty{color:var(--fg-muted);font-style:italic}
    mark.study-highlight{background:color-mix(in srgb,var(--accent) 35%,transparent);color:inherit;border-radius:3px;padding:0 .08em;box-shadow:inset 0 -2px 0 var(--accent);cursor:pointer}
    mark.study-highlight:hover,mark.study-highlight:focus{background:color-mix(in srgb,var(--accent) 55%,transparent);outline:2px solid var(--accent);outline-offset:1px}
    @media(max-width:480px){#study-panel{right:12px;bottom:80px}#study-toggle{right:16px;bottom:16px}}
  `;
  document.head.append(style);

  const toggle = document.createElement('button');
  toggle.id = 'study-toggle'; toggle.type = 'button'; toggle.title = 'Ativar modo estudo'; toggle.setAttribute('aria-label', toggle.title); toggle.setAttribute('aria-pressed', 'false');
  toggle.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6.2C9.7 4.5 6.4 4.1 3 5.2v13.1c3.5-1.1 6.7-.7 9 1.1 2.3-1.8 5.5-2.2 9-1.1V5.2c-3.4-1.1-6.7-.7-9 1z"/><path d="M12 6.5v12.7M6.5 8.4c1.3-.1 2.5.1 3.5.6m8-0.6c-1.3-.1-2.5.1-3.5.6M6.5 11.8c1.3-.1 2.5.1 3.5.6m8-0.6c-1.3-.1-2.5.1-3.5.6"/></svg>';
  const panel = document.createElement('section'); panel.id = 'study-panel'; panel.hidden = true;
  panel.innerHTML = '<strong>Modo estudo</strong><p>Selecione um trecho para grifar ou registrar uma reflexão.</p><blockquote id="study-selection-preview">Selecione um trecho do texto.</blockquote><div class="study-actions"><button type="button" id="study-highlight-action">✦ Grifar seleção</button><button type="button" class="secondary" id="study-note-action">✎ Anotar</button><button type="button" class="secondary" id="study-prayer-action">Oração de Santo Tomás</button></div><form id="study-note-composer" hidden><input id="study-note-title" maxlength="100" placeholder="Título da anotação" aria-label="Título da anotação"><textarea id="study-note-content" required maxlength="5000" placeholder="Escreva sua reflexão..." aria-label="Texto da anotação"></textarea><div class="study-actions"><button type="submit">Salvar anotação</button><button type="button" class="secondary" id="study-note-cancel">Cancelar</button></div></form><p id="study-status" role="status" aria-live="polite"></p>';
  const prayerModal = document.createElement('div'); prayerModal.id = 'study-prayer'; prayerModal.hidden = true;
  prayerModal.innerHTML = '<section id="study-prayer-card" role="dialog" aria-modal="true" aria-labelledby="study-prayer-title"><h2 id="study-prayer-title">Oração de Santo Tomás de Aquino para antes dos estudos</h2><p></p><button type="button" id="study-prayer-close">Começar a estudar</button></section>';
  prayerModal.querySelector('p').textContent = prayer;
  const menu = document.createElement('aside'); menu.id = 'study-highlight-menu'; menu.hidden = true;
  menu.innerHTML = '<h3>Trecho grifado</h3><blockquote id="study-highlight-quote"></blockquote><h3>Sua reflexão</h3><p id="study-highlight-reflection" class="is-empty">Nenhuma reflexão adicionada.</p><div class="study-actions"><button type="button" data-action="edit">Editar reflexão</button><button type="button" class="secondary" data-action="delete">Excluir grifo</button><button type="button" class="secondary" data-action="close">Fechar</button></div><form id="study-highlight-form" hidden><textarea id="study-reflection" maxlength="2000" placeholder="Escreva uma reflexão sobre este trecho..."></textarea><div class="study-actions"><button type="submit">Salvar reflexão</button><button type="button" class="secondary" data-action="cancel">Cancelar</button></div></form><p id="study-highlight-status" role="status" aria-live="polite"></p>';
  document.body.append(toggle, panel, prayerModal, menu);

  let user = null, active = false, pendingSelection = null, focusedMark = null, refreshVersion = 0;
  const pagePath = location.pathname;
  const storageKey = id => `catolicWebStudyMode:${id}`;
  const prayerSeenKey = id => `catolicWebStudyPrayerSeen:${id}`;
  const root = () => document.querySelector('[data-study-root]') || document.querySelector('main') || document.querySelector('article') || document.body;
  const status = panel.querySelector('#study-status'), preview = panel.querySelector('#study-selection-preview');
  const composer = panel.querySelector('#study-note-composer');
  const menuForm = menu.querySelector('#study-highlight-form'), menuStatus = menu.querySelector('#study-highlight-status');

  function showLoginPrompt(message) {
    status.replaceChildren(document.createTextNode(message + ' '));
    const link = document.createElement('a');
    link.className = 'study-login-link'; link.href = 'perfil.html'; link.textContent = 'Ir para o login';
    status.append(link);
  }

  function textNodes() {
    const walker = document.createTreeWalker(root(), NodeFilter.SHOW_TEXT, { acceptNode(node) {
      if (!node.nodeValue || node.parentElement.closest('script,style,noscript,textarea,input,button,select,option,[contenteditable="true"],#study-panel,#study-prayer,#study-highlight-menu,mark.study-highlight')) return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    }});
    const nodes = []; let node; while ((node = walker.nextNode())) nodes.push(node); return nodes;
  }
  function snapshot() {
    const nodes = textNodes(); let text = ''; const spans = [];
    for (const node of nodes) { const start = text.length; text += node.nodeValue; spans.push({ node, start, end: text.length }); }
    return { text, spans };
  }
  function pointOffset(node, offset, spans) {
    const span = spans.find(item => item.node === node);
    if (span) return span.start + offset;
    const parent = node.nodeType === Node.TEXT_NODE ? node.parentNode : node;
    const related = spans.filter(item => parent.contains(item.node));
    if (!related.length) return null;
    if (node.nodeType === Node.ELEMENT_NODE) {
      const before = [...node.childNodes].slice(0, offset);
      const last = spans.filter(item => before.some(child => child === item.node || child.contains?.(item.node))).pop();
      return last ? last.end : related[0].start;
    }
    return null;
  }
  function rangeAt(start, end, spans) {
    const first = spans.find(item => start >= item.start && start < item.end);
    const last = spans.find(item => end > item.start && end <= item.end);
    if (!first || !last) return null;
    const range = document.createRange(); range.setStart(first.node, start - first.start); range.setEnd(last.node, end - last.start); return range;
  }
  function locate(quote, prefix = '', suffix = '', text) {
    if (!quote) return -1;
    let at = text.indexOf(quote), found = -1;
    while (at !== -1) {
      const before = text.slice(Math.max(0, at - prefix.length), at), after = text.slice(at + quote.length, at + quote.length + suffix.length);
      if ((!prefix || before.endsWith(prefix)) && (!suffix || after.startsWith(suffix))) { found = at; break; }
      at = text.indexOf(quote, at + 1);
    }
    return found;
  }
  function getSelection() {
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed || !selection.toString().trim()) return null;
    const selectedRange = selection.getRangeAt(0); if (!root().contains(selectedRange.commonAncestorContainer)) return null;
    const { text, spans } = snapshot();
    const start = pointOffset(selectedRange.startContainer, selectedRange.startOffset, spans);
    const end = pointOffset(selectedRange.endContainer, selectedRange.endOffset, spans);
    if (start === null || end === null || end <= start) return null;
    const quote = text.slice(start, end).trim(); if (!quote) return null;
    const leading = text.slice(start, end).indexOf(quote), exactStart = start + leading, exactEnd = exactStart + quote.length;
    return { quote, prefix: text.slice(Math.max(0, exactStart - 64), exactStart), suffix: text.slice(exactEnd, exactEnd + 64) };
  }
  function setActive(value, showPrayer = false) {
    active = value; toggle.setAttribute('aria-pressed', String(active));
    toggle.title = active ? 'Desativar modo estudo' : 'Ativar modo estudo'; toggle.setAttribute('aria-label', toggle.title); panel.hidden = !active;
    if (user) localStorage.setItem(storageKey(user.id), String(active));
    if (active) {
      refreshHighlights();
      if (showPrayer) prayerModal.hidden = false;
      else if (user && localStorage.getItem(prayerSeenKey(user.id)) !== 'true') {
        localStorage.setItem(prayerSeenKey(user.id), 'true'); prayerModal.hidden = false;
      }
    }
    else { prayerModal.hidden = true; menu.hidden = true; }
  }
  async function refreshHighlights() {
    const version = ++refreshVersion;
    document.querySelectorAll('mark.study-highlight').forEach(mark => mark.replaceWith(document.createTextNode(mark.textContent)));
    if (!active || !user) return;
    const currentUser = user.id;
    const { data, error } = await client.from('study_highlights').select('id,quote,prefix,suffix,reflection').eq('user_id', currentUser).eq('page_path', pagePath);
    if (error || !active || !user || user.id !== currentUser || version !== refreshVersion) return;
    const { text, spans } = snapshot();
    const matches = (data || []).map(item => ({ item, at: locate(item.quote, item.prefix || '', item.suffix || '', text) })).filter(match => match.at >= 0).sort((a,b) => b.at - a.at);
    for (const { item, at } of matches) {
      const range = rangeAt(at, at + item.quote.length, spans); if (!range) continue;
      const mark = document.createElement('mark'); mark.className = 'study-highlight';
      Object.assign(mark.dataset, { highlightId: item.id, quote: item.quote, prefix: item.prefix || '', suffix: item.suffix || '', reflection: item.reflection || '' });
      mark.tabIndex = 0; mark.setAttribute('role','button'); mark.setAttribute('aria-label','Opções do grifo');
      try { mark.append(range.extractContents()); range.insertNode(mark); } catch (_) { /* O restante da página continua utilizável */ }
    }
  }
  let refreshTimer;
  window.catolicWebStudyMode = {
    refresh() {
      if (!active) return;
      window.clearTimeout(refreshTimer);
      refreshTimer = window.setTimeout(refreshHighlights, 120);
    }
  };

  toggle.addEventListener('click', () => setActive(!active));
  panel.querySelector('#study-prayer-action').addEventListener('click', () => { prayerModal.hidden = false; });
  panel.querySelector('#study-highlight-action').addEventListener('click', async () => {
    if (!user) { showLoginPrompt('Entre na sua conta para salvar seus grifos.'); return; }
    const selected = getSelection() || pendingSelection;
    if (!selected) { status.textContent = 'Selecione um trecho do texto primeiro.'; return; }
    const { error } = await client.from('study_highlights').insert([{ user_id: user.id, page_path: pagePath, ...selected }]);
    if (error) { const hint = error.message.includes('study_highlights') ? ' Aplique a migração supabase/migrations/20261211120000_study_highlights.sql no Supabase.' : ''; status.textContent = `Não foi possível salvar o grifo: ${error.message}.${hint}`; return; }
    pendingSelection = null; window.getSelection()?.removeAllRanges(); status.textContent = 'Grifo salvo. Clique nele para editar, refletir ou excluir.'; await refreshHighlights();
  });
  panel.querySelector('#study-note-action').addEventListener('click', () => {
    if (!user) { showLoginPrompt('Entre na sua conta para salvar anotações.'); return; }
    composer.hidden = false; panel.querySelector('#study-note-title').focus();
  });
  panel.querySelector('#study-note-cancel').addEventListener('click', () => { composer.reset(); composer.hidden = true; });
  composer.addEventListener('submit', async event => {
    event.preventDefault(); if (!user) { showLoginPrompt('Entre na sua conta para salvar anotações.'); return; }
    const selected = getSelection() || pendingSelection, title = panel.querySelector('#study-note-title').value.trim(), content = panel.querySelector('#study-note-content').value.trim();
    const noteContent = selected ? `> ${selected.quote}\n\n${content}\n\nFonte: ${pagePath}` : content;
    const { error } = await client.from('notes').insert([{ user_id: user.id, title, content: noteContent }]);
    if (error) status.textContent = `Não foi possível salvar: ${error.message}`;
    else { pendingSelection = null; window.getSelection()?.removeAllRanges(); composer.reset(); composer.hidden = true; status.textContent = 'Anotação salva no Ordo Vitae.'; preview.textContent = 'Selecione um trecho do texto.'; }
  });
  document.addEventListener('selectionchange', () => {
    if (!active) return; pendingSelection = getSelection(); preview.textContent = pendingSelection?.quote || 'Selecione um trecho do texto.';
  });

  function openMenu(mark) {
    focusedMark = mark; menu.querySelector('#study-highlight-quote').textContent = `“${mark.dataset.quote}”`;
    const reflection = menu.querySelector('#study-highlight-reflection');
    reflection.textContent = mark.dataset.reflection || 'Nenhuma reflexão adicionada.';
    reflection.classList.toggle('is-empty', !mark.dataset.reflection);
    menu.querySelector('#study-reflection').value = mark.dataset.reflection || ''; menuForm.hidden = true;
    menuStatus.textContent = '';
    menu.hidden = false;
    const rect = mark.getBoundingClientRect(), width = Math.min(320, innerWidth - 24), height = menu.offsetHeight || 180;
    menu.style.left = `${Math.max(12, Math.min(rect.left, innerWidth - width - 12))}px`;
    menu.style.top = `${rect.bottom + height + 12 < innerHeight ? rect.bottom + 8 : Math.max(12, rect.top - height - 8)}px`;
  }
  document.addEventListener('click', async event => {
    const mark = event.target.closest?.('mark.study-highlight');
    if (mark && user && active) { openMenu(mark); return; }
    const action = event.target.closest?.('#study-highlight-menu [data-action]')?.dataset.action;
    if (action && focusedMark) {
      if (action === 'close') { menu.hidden = true; return; }
      if (action === 'cancel') { menuForm.hidden = true; return; }
      if (action === 'edit') {
        menuForm.hidden = false; menu.querySelector('#study-reflection').focus(); return;
      }
      if (action === 'delete') {
        const { error } = await client.from('study_highlights').delete().eq('id', focusedMark.dataset.highlightId).eq('user_id', user.id);
        if (error) menuStatus.textContent = `Não foi possível excluir: ${error.message}`;
        else { menu.hidden = true; await refreshHighlights(); }
        return;
      }
    }
    if (!menu.contains(event.target)) menu.hidden = true;
  });
  menuForm.addEventListener('submit', async event => {
    event.preventDefault(); if (!user || !focusedMark) return;
    const reflection = menu.querySelector('#study-reflection').value.trim();
    const { error } = await client.from('study_highlights').update({ reflection }).eq('id', focusedMark.dataset.highlightId).eq('user_id', user.id);
    if (error) menuStatus.textContent = `Não foi possível salvar: ${error.message}`;
    else {
      focusedMark.dataset.reflection = reflection;
      const display = menu.querySelector('#study-highlight-reflection');
      display.textContent = reflection || 'Nenhuma reflexão adicionada.';
      display.classList.toggle('is-empty', !reflection);
      menuForm.hidden = true; menuStatus.textContent = 'Reflexão salva.';
    }
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') { menu.hidden = true; prayerModal.hidden = true; }
    if ((event.key === 'Enter' || event.key === ' ') && event.target.matches?.('mark.study-highlight')) { event.preventDefault(); openMenu(event.target); }
  });
  prayerModal.querySelector('#study-prayer-close').addEventListener('click', () => { prayerModal.hidden = true; });
  prayerModal.addEventListener('click', event => { if (event.target === prayerModal) prayerModal.hidden = true; });
  client.auth.getSession().then(({ data }) => {
    user = data.session?.user || null;
    if (!user) { toggle.title = 'Entre para salvar seus grifos e anotações'; toggle.setAttribute('aria-label', toggle.title); return; }
    if (localStorage.getItem(storageKey(user.id)) === 'true') setActive(true);
  });
  client.auth.onAuthStateChange((_event, session) => {
    user = session?.user || null;
    if (user) { if (localStorage.getItem(storageKey(user.id)) === 'true') setActive(true); }
    else { setActive(false); refreshVersion++; document.querySelectorAll('mark.study-highlight').forEach(mark => mark.replaceWith(document.createTextNode(mark.textContent))); }
  });
})();
