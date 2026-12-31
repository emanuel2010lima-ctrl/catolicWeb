(() => {
  'use strict';

  const Core = window.MeditacaoCore;
  if (!Core) return;

  const STORAGE_KEY = 'catolicWeb.meditacao.prefs.v1';
  const BOUQUET_KEY = 'catolicWeb.meditacao.ramalhete.v1';
  const AUDIO_CTOR = window.AudioContext || window.webkitAudioContext;
  const WARNING_TEXT = 'Acima de uma hora: São Francisco de Sales recomenda uma hora por dia e aconselha não prolongar o tempo sem que o diretor espiritual o tenha fixado expressamente (Filoteia, II, 1, n. 3).';

  const STAGE_TIPS = {
    preparacao: 'Coloque-se na presença de Deus, invoque o Espírito Santo e a Virgem Maria, proponha o mistério e componha o lugar.',
    consideracao: 'Aplique o entendimento ao mistério com calma. O fim não é acumular pensamentos, mas chegar ao amor e à prática das virtudes.',
    afeicoes: 'Responda a Deus com o coração: admire, agradeça, peça perdão, ame. Converse com ele como um amigo.',
    resolucoes: 'Escolha um ou dois propósitos concretos e particulares para viver hoje. A meditação termina na prática.',
    conclusao: 'Agradeça, ofereça-se a Deus, suplique pela Igreja e pelos outros, reze o Pai-Nosso e a Ave-Maria. Prepare o seu ramalhete espiritual.',
    livre: 'Use este tempo para rezar como preferir: medite uma passagem, reze o Rosário, faça um colóquio com Deus ou permaneça em sua presença.'
  };

  const $ = (id) => document.getElementById(id);
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  function readJson(key) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (error) {
      return null;
    }
  }

  function writeJson(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (error) {
      return false;
    }
  }

  function removeKey(key) {
    try {
      localStorage.removeItem(key);
    } catch (error) {
      /* armazenamento indisponível */
    }
  }

  let prefs = Core.sanitizarPreferencias(readJson(STORAGE_KEY));
  let activeMode = prefs.modo;
  let session = null;
  let intervalId = null;
  let audioCtx = null;

  function savePrefs() {
    writeJson(STORAGE_KEY, prefs);
  }

  function sumEtapas(etapas) {
    return etapas.reduce((acc, valor) => acc + valor, 0);
  }

  function focoNome(id) {
    const foco = Core.FOCOS.find((item) => item.id === id);
    return foco ? foco.nome : Core.FOCOS[0].nome;
  }

  function etapaMeta(id) {
    return Core.ETAPAS.find((item) => item.id === id) || { id: id, nome: 'Tempo livre', citacao: '' };
  }

  function scrollToEl(el, block) {
    if (!el) return;
    el.scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth', block: block || 'nearest' });
  }

  /* ---------- Abas de modo ---------- */
  const modeTabs = Array.from(document.querySelectorAll('.mode-tabs [role="tab"]'));

  function updateTabs() {
    modeTabs.forEach((tab) => {
      const selected = tab.dataset.mode === activeMode;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
    });
    $('setup-guiado').hidden = activeMode !== 'guiado';
    $('setup-livre').hidden = activeMode !== 'livre';
  }

  function setMode(mode) {
    activeMode = mode === 'livre' ? 'livre' : 'guiado';
    prefs.modo = activeMode;
    savePrefs();
    syncSetup();
  }

  modeTabs.forEach((tab, index) => {
    tab.addEventListener('click', () => setMode(tab.dataset.mode));
    tab.addEventListener('keydown', (event) => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      let nextIndex = index;
      if (event.key === 'ArrowRight') nextIndex = (index + 1) % modeTabs.length;
      else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + modeTabs.length) % modeTabs.length;
      else if (event.key === 'Home') nextIndex = 0;
      else if (event.key === 'End') nextIndex = modeTabs.length - 1;
      const next = modeTabs[nextIndex];
      next.focus();
      setMode(next.dataset.mode);
    });
  });

  /* ---------- Modo guiado: foco e etapas ---------- */
  function renderFocusOptions() {
    const grid = $('focus-grid');
    grid.replaceChildren();
    Core.FOCOS.forEach((foco) => {
      const label = document.createElement('label');
      label.className = 'focus-option';
      const input = document.createElement('input');
      input.type = 'radio';
      input.name = 'guided-focus';
      input.value = foco.id;
      input.checked = foco.id === prefs.foco;
      const body = document.createElement('span');
      body.className = 'focus-option-body';
      const strong = document.createElement('strong');
      strong.textContent = foco.nome;
      const desc = document.createElement('span');
      desc.textContent = foco.descricao;
      body.append(strong, desc);
      label.append(input, body);
      input.addEventListener('change', () => {
        if (!input.checked) return;
        prefs.foco = foco.id;
        const total = sumEtapas(prefs.etapasMinutos);
        prefs.etapasMinutos = Core.alocarMinutos(total, prefs.foco);
        savePrefs();
        syncSetup();
      });
      grid.append(label);
    });
  }

  function handleStageChange(input) {
    const idx = Number(input.dataset.index);
    const outros = prefs.etapasMinutos.reduce((acc, valor, i) => (i === idx ? acc : acc + valor), 0);
    const maxEtapa = Math.max(1, 180 - outros);
    const valor = Core.limitarMinutos(input.value, 1, maxEtapa, prefs.etapasMinutos[idx]);
    const etapas = prefs.etapasMinutos.slice();
    etapas[idx] = valor;
    prefs.etapasMinutos = etapas;
    savePrefs();
    syncSetup();
  }

  function renderStageRows() {
    const grid = $('stage-rows');
    grid.replaceChildren();
    Core.ETAPAS.forEach((etapa, index) => {
      const label = document.createElement('label');
      label.className = 'stage-row';
      label.setAttribute('for', `stage-${etapa.id}`);

      const number = document.createElement('span');
      number.className = 'stage-row-number';
      number.setAttribute('aria-hidden', 'true');
      number.textContent = String(index + 1).padStart(2, '0');

      const name = document.createElement('span');
      name.className = 'stage-row-name';
      name.textContent = etapa.nome;
      const cite = document.createElement('small');
      cite.textContent = etapa.citacao;
      name.append(cite);

      const field = document.createElement('span');
      field.className = 'stage-row-input';
      const input = document.createElement('input');
      input.type = 'number';
      input.id = `stage-${etapa.id}`;
      input.dataset.index = String(index);
      input.min = '1';
      input.max = '180';
      input.step = '1';
      input.inputMode = 'numeric';
      input.value = String(prefs.etapasMinutos[index]);
      input.setAttribute('aria-label', `${etapa.nome} — minutos`);
      input.addEventListener('change', () => handleStageChange(input));
      const unit = document.createElement('span');
      unit.textContent = 'min';
      unit.setAttribute('aria-hidden', 'true');
      field.append(input, unit);

      label.append(number, name, field);
      grid.append(label);
    });
  }

  function setWarning(el, minutos) {
    const mostrar = minutos > 60;
    el.hidden = !mostrar;
    el.textContent = mostrar ? WARNING_TEXT : '';
  }

  function syncSetup() {
    updateTabs();

    document.querySelectorAll('#focus-grid input[name="guided-focus"]').forEach((input) => {
      input.checked = input.value === prefs.foco;
    });

    const soma = sumEtapas(prefs.etapasMinutos);
    document.querySelectorAll('#stage-rows input').forEach((input, index) => {
      input.value = String(prefs.etapasMinutos[index]);
      const outros = soma - prefs.etapasMinutos[index];
      input.max = String(Math.max(1, 180 - outros));
    });
    $('guided-total').value = String(soma);
    $('guided-sum').textContent = `${soma} min`;
    setWarning($('guided-warning'), soma);
    document.querySelectorAll('#guided-presets .chip').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(Number(btn.dataset.minutos) === soma));
    });

    $('free-total').value = String(prefs.totalLivre);
    setWarning($('free-warning'), prefs.totalLivre);
    document.querySelectorAll('#free-presets .chip').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(Number(btn.dataset.minutos) === prefs.totalLivre));
    });

    const volumePct = Math.round(prefs.volume * 100);
    $('bell-enabled').disabled = !AUDIO_CTOR;
    $('test-bell').disabled = !AUDIO_CTOR;
    $('bell-enabled').checked = Boolean(AUDIO_CTOR) && prefs.som;
    $('bell-volume').value = String(volumePct);
    $('volume-label').textContent = `${volumePct}%`;
    $('bell-support').hidden = Boolean(AUDIO_CTOR);
  }

  /* ---------- Controles de configuração ---------- */
  $('guided-total').addEventListener('change', (event) => {
    const padrao = sumEtapas(prefs.etapasMinutos);
    const total = Core.limitarMinutos(event.target.value, 5, 180, padrao);
    prefs.etapasMinutos = Core.alocarMinutos(total, prefs.foco);
    savePrefs();
    syncSetup();
  });

  document.querySelectorAll('#guided-presets .chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      prefs.etapasMinutos = Core.alocarMinutos(Number(btn.dataset.minutos), prefs.foco);
      savePrefs();
      syncSetup();
    });
  });

  $('restore-stages').addEventListener('click', () => {
    const total = Core.limitarMinutos(sumEtapas(prefs.etapasMinutos), 5, 180, 60);
    prefs.etapasMinutos = Core.alocarMinutos(total, prefs.foco);
    savePrefs();
    syncSetup();
  });

  $('free-total').addEventListener('change', (event) => {
    prefs.totalLivre = Core.limitarMinutos(event.target.value, 1, 180, prefs.totalLivre);
    savePrefs();
    syncSetup();
  });

  document.querySelectorAll('#free-presets .chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      prefs.totalLivre = Number(btn.dataset.minutos);
      savePrefs();
      syncSetup();
    });
  });

  $('bell-enabled').addEventListener('change', (event) => {
    prefs.som = event.target.checked;
    savePrefs();
  });

  $('bell-volume').addEventListener('input', (event) => {
    prefs.volume = Math.min(1, Math.max(0, Number(event.target.value) / 100));
    $('volume-label').textContent = `${Math.round(prefs.volume * 100)}%`;
    savePrefs();
  });

  $('test-bell').addEventListener('click', () => {
    prefs.volume = Math.min(1, Math.max(0, Number($('bell-volume').value) / 100));
    savePrefs();
    playBell('test');
  });

  /* ---------- Sino suave (Web Audio) ---------- */
  function getAudioContext() {
    if (!AUDIO_CTOR) return null;
    if (!audioCtx) {
      try {
        audioCtx = new AUDIO_CTOR();
      } catch (error) {
        return null;
      }
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playTone(ctx, frequency, start, duration, level) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(frequency, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(level, start + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration + 0.05);
  }

  function playBell(kind) {
    if (kind !== 'test' && !prefs.som) return;
    if (prefs.volume <= 0) return;
    const ctx = getAudioContext();
    if (!ctx) return;
    const level = Math.max(0.0002, prefs.volume * 0.16);
    const now = ctx.currentTime + 0.03;
    if (kind === 'finish') {
      playTone(ctx, 523.25, now, 1.7, level);
      playTone(ctx, 659.25, now + 0.45, 1.7, level * 0.9);
      playTone(ctx, 783.99, now + 0.9, 2.3, level * 0.85);
    } else {
      playTone(ctx, 659.25, now, 1.6, level);
      playTone(ctx, 987.77, now, 1.1, level * 0.22);
    }
  }

  /* ---------- Temporizador ---------- */
  function elapsedSeconds() {
    if (!session) return 0;
    if (!session.running) return session.elapsedBase;
    return session.elapsedBase + Math.max(0, (Date.now() - session.startedAt) / 1000);
  }

  function announce(text) {
    $('timer-announcement').textContent = text;
  }

  function updateToggleButton() {
    const running = Boolean(session && session.running);
    $('toggle-timer').innerHTML = running
      ? '<i class="fa-solid fa-pause" aria-hidden="true"></i> Pausar'
      : '<i class="fa-solid fa-play" aria-hidden="true"></i> Continuar';
  }

  function buildRail() {
    const rail = $('stage-rail');
    rail.replaceChildren();
    session.plano.etapas.forEach((etapa, index) => {
      const seg = document.createElement('span');
      seg.className = 'rail-seg';
      seg.style.flexGrow = String(etapa.segundos);
      const meta = Core.ETAPAS[index];
      seg.title = `${meta.nome}: ${etapa.minutos} min`;
      rail.append(seg);
    });
  }

  function updateRail(currentIndex) {
    Array.from($('stage-rail').children).forEach((seg, index) => {
      seg.classList.toggle('is-done', index < currentIndex);
      seg.classList.toggle('is-current', index === currentIndex);
    });
  }

  function renderStage(etapa, loc) {
    if (session.renderedIndex === loc.indiceEtapa) return;
    session.renderedIndex = loc.indiceEtapa;
    const meta = etapaMeta(etapa.id);
    if (etapa.id === 'livre') {
      $('player-stage-citation').hidden = true;
      $('player-stage-citation').textContent = '';
      $('player-stage-title').textContent = 'Tempo livre';
      $('player-stage-count').textContent = 'Tempo livre';
      $('ring-label').textContent = 'tempo restante';
    } else {
      const emFoco = prefs.foco === etapa.id;
      $('player-stage-citation').hidden = false;
      $('player-stage-citation').textContent = emFoco ? `${meta.citacao} · etapa em foco` : meta.citacao;
      $('player-stage-title').textContent = meta.nome;
      $('player-stage-count').textContent = `Etapa ${loc.indiceEtapa + 1} de ${session.plano.etapas.length}`;
      $('ring-label').textContent = 'restante da etapa';
      updateRail(loc.indiceEtapa);
    }
    $('player-stage-tip').textContent = STAGE_TIPS[etapa.id] || '';
  }

  function renderTime(loc) {
    const percent = Math.max(0, Math.min(100, loc.progressoEtapa * 100));
    $('timer-ring').style.setProperty('--progress', `${percent.toFixed(2)}%`);
    $('ring-time').textContent = Core.formatarTempo(loc.restanteEtapaSegundos);
    $('player-totals').textContent = `Tempo total: ${Core.formatarTempo(session.plano.totalSegundos)} · restante: ${Core.formatarTempo(loc.restanteTotalSegundos)}`;
  }

  function tick(initial) {
    if (!session || session.finished) return;
    const loc = Core.localizarNoPlano(session.plano, elapsedSeconds());
    if (loc.terminado) {
      finishSession();
      return;
    }
    const etapa = session.plano.etapas[loc.indiceEtapa];
    if (initial) {
      session.lastIndex = loc.indiceEtapa;
    } else if (loc.indiceEtapa !== session.lastIndex) {
      const anterior = etapaMeta(session.plano.etapas[session.lastIndex].id);
      const atual = etapaMeta(etapa.id);
      session.lastIndex = loc.indiceEtapa;
      if (session.plano.modo === 'guiado') {
        playBell('stage');
        announce(`Etapa concluída: ${anterior.nome}. Agora: ${atual.nome}.`);
      }
    }
    renderStage(etapa, loc);
    renderTime(loc);
  }

  async function requestWakeLock() {
    if (!session || !session.running || !('wakeLock' in navigator)) return;
    const atual = session;
    try {
      const lock = await navigator.wakeLock.request('screen');
      if (session === atual && atual.running) {
        atual.wakeLock = lock;
      } else {
        lock.release().catch(() => {});
      }
    } catch (error) {
      /* wake lock indisponível ou negado */
    }
  }

  function releaseWakeLock() {
    if (!session || !session.wakeLock) return;
    try {
      session.wakeLock.release();
    } catch (error) {
      /* ignora */
    }
    session.wakeLock = null;
  }

  function clearTimerInterval() {
    if (intervalId) {
      clearInterval(intervalId);
      intervalId = null;
    }
  }

  function startSession() {
    if (session && !session.finished) return;
    let plano;
    if (activeMode === 'guiado') {
      plano = Core.criarPlano({ modo: 'guiado', foco: prefs.foco, etapasMinutos: prefs.etapasMinutos });
    } else {
      plano = Core.criarPlano({ modo: 'livre', totalMinutos: prefs.totalLivre });
    }
    const mystery = $('meditation-mystery').value.trim();
    session = {
      plano: plano,
      mystery: mystery,
      elapsedBase: 0,
      startedAt: Date.now(),
      running: true,
      finished: false,
      lastIndex: null,
      renderedIndex: null,
      wakeLock: null
    };
    $('timer-setup-card').hidden = true;
    $('timer-finish').hidden = true;
    $('timer-player').hidden = false;
    if (plano.modo === 'guiado') {
      $('player-mode').textContent = `Etapas guiadas · ${focoNome(prefs.foco)}`;
      $('skip-stage').hidden = false;
      $('stage-rail').hidden = false;
      buildRail();
    } else {
      $('player-mode').textContent = 'Tempo livre';
      $('skip-stage').hidden = true;
      $('stage-rail').hidden = true;
      $('stage-rail').replaceChildren();
    }
    if (mystery) {
      $('player-mystery').hidden = false;
      $('player-mystery-text').textContent = mystery;
    } else {
      $('player-mystery').hidden = true;
      $('player-mystery-text').textContent = '';
    }
    $('timer-announcement').textContent = '';
    updateToggleButton();
    getAudioContext();
    requestWakeLock();
    tick(true);
    clearTimerInterval();
    intervalId = setInterval(() => tick(false), 250);
    scrollToEl($('timer-player'), 'nearest');
  }

  function pauseSession() {
    if (!session || session.finished || !session.running) return;
    session.elapsedBase = elapsedSeconds();
    session.running = false;
    session.startedAt = null;
    clearTimerInterval();
    releaseWakeLock();
    updateToggleButton();
    tick(false);
    if (session && !session.finished) announce('Meditação pausada.');
  }

  function resumeSession() {
    if (!session || session.finished || session.running) return;
    session.startedAt = Date.now();
    session.running = true;
    clearTimerInterval();
    intervalId = setInterval(() => tick(false), 250);
    requestWakeLock();
    updateToggleButton();
    tick(false);
    if (session && !session.finished) announce('Meditação retomada.');
  }

  function skipStage() {
    if (!session || session.finished || session.plano.modo !== 'guiado') return;
    const loc = Core.localizarNoPlano(session.plano, elapsedSeconds());
    const indice = Math.min(loc.indiceEtapa, session.plano.etapas.length - 1);
    let fim = 0;
    for (let i = 0; i <= indice; i += 1) fim += session.plano.etapas[i].segundos;
    session.elapsedBase = fim;
    if (session.running) session.startedAt = Date.now();
    tick(false);
  }

  function loadBouquet() {
    const stored = readJson(BOUQUET_KEY);
    const textarea = $('spiritual-bouquet');
    const status = $('bouquet-status');
    if (stored && typeof stored.texto === 'string') {
      textarea.value = stored.texto;
      status.textContent = stored.texto.trim() ? 'Ramalhete salvo neste navegador.' : '';
    } else {
      textarea.value = '';
      status.textContent = '';
    }
  }

  function finishSession() {
    if (!session || session.finished) return;
    const plano = session.plano;
    const mystery = session.mystery;
    session.finished = true;
    session.running = false;
    session.elapsedBase = plano.totalSegundos;
    clearTimerInterval();
    releaseWakeLock();
    $('timer-player').hidden = true;
    $('timer-finish').hidden = false;
    const minutos = Math.round(plano.totalSegundos / 60);
    let resumo = plano.modo === 'guiado'
      ? `Você percorreu as etapas da meditação (${minutos} min). Leve para o dia a resolução que Deus inspirou.`
      : `Você reservou ${minutos} min para orar. Leve para o dia a resolução que Deus inspirou.`;
    if (mystery) resumo += ` Mistério: ${mystery}.`;
    $('finish-summary').textContent = resumo;
    loadBouquet();
    playBell('finish');
    announce('Meditação concluída. Graças a Deus.');
    const finish = $('timer-finish');
    finish.focus({ preventScroll: true });
    scrollToEl(finish, 'nearest');
    session = null;
  }

  function endSession() {
    clearTimerInterval();
    releaseWakeLock();
    session = null;
    $('timer-player').hidden = true;
    $('timer-finish').hidden = true;
    $('timer-setup-card').hidden = false;
    $('timer-announcement').textContent = '';
    syncSetup();
    scrollToEl($('timer-setup-card'), 'nearest');
  }

  $('start-timer').addEventListener('click', startSession);
  $('toggle-timer').addEventListener('click', () => {
    if (!session || session.finished) return;
    if (session.running) pauseSession();
    else resumeSession();
  });
  $('skip-stage').addEventListener('click', skipStage);
  $('end-timer').addEventListener('click', endSession);
  $('new-meditation').addEventListener('click', () => {
    $('timer-finish').hidden = true;
    $('timer-setup-card').hidden = false;
    syncSetup();
    scrollToEl($('timer-setup-card'), 'nearest');
    $('start-timer').focus({ preventScroll: true });
  });

  $('spiritual-bouquet').addEventListener('input', (event) => {
    const texto = event.target.value;
    const status = $('bouquet-status');
    if (!texto.trim()) {
      removeKey(BOUQUET_KEY);
      status.textContent = '';
      return;
    }
    const ok = writeJson(BOUQUET_KEY, { texto: texto, atualizadoEm: new Date().toISOString() });
    status.textContent = ok ? 'Salvo neste navegador.' : 'Não foi possível salvar neste navegador.';
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden || !session || session.finished) return;
    if (session.running) {
      tick(false);
      requestWakeLock();
    }
  });

  renderFocusOptions();
  renderStageRows();
  syncSetup();
  updateTabs();
})();
