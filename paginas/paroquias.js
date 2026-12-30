(function () {
  'use strict';

  var Core = window.ParoquiasCore;
  var Dados = window.ParoquiasDados;
  var Comunidade = window.ParoquiasComunidade || null;
  var Registro = window.ParoquiasRegistro || null;
  var Pedido = window.ParoquiasPedido || null;
  var auth = window.catolicWebSupabase || null;

  if (Comunidade && typeof Comunidade.configurar === 'function') {
    Comunidade.configurar({ client: auth });
  }

  var INICIO = { lat: -20.8119, lng: -49.3767, zoom: 12, rotulo: 'São José do Rio Preto' };
  var BRASIL_LIMITES = { oeste: -74, sul: -34, leste: -34, norte: 6 };
  var BRASIL_BOUNDS = [[-34, -74], [6, -34]];
  var LIMITE_AREA = 100;
  var DIAS_DETALHE = 7;
  var RAIO_PERTO_KM = 25;
  var LIMITE_PERTO = 50;
  var JANELA_IGNORAR_MS = 900;

  var el = {
    formBusca: document.getElementById('form-busca-cidade'),
    inputCidade: document.getElementById('busca-cidade'),
    btnBuscar: document.getElementById('btn-buscar-cidade'),
    btnPerto: document.getElementById('btn-perto-de-mim'),
    sugestoes: document.getElementById('sugestoes-cidade'),
    chips: Array.prototype.slice.call(document.querySelectorAll('.paroquias-chip')),
    buscaParoquia: document.getElementById('busca-paroquia'),
    filtroHorario: document.getElementById('filtro-horario'),
    filtroPeriodo: document.getElementById('filtro-periodo'),
    limparFiltros: document.getElementById('limpar-filtros-paroquia'),
    status: document.getElementById('status-paroquias'),
    aviso: document.getElementById('aviso-paroquias'),
    mapa: document.getElementById('mapa-paroquias'),
    btnBrasil: document.getElementById('btn-brasil'),
    contexto: document.getElementById('contexto-lista'),
    lista: document.getElementById('lista-paroquias')
  };

  if (!el.mapa || !el.lista || !el.formBusca || !el.inputCidade || !el.buscaParoquia || !el.filtroHorario || !el.filtroPeriodo || !el.limparFiltros || !Core || !Dados || !window.L) {
    if (el.aviso) {
      el.aviso.hidden = false;
      el.aviso.textContent = 'Não foi possível iniciar o mapa de paróquias neste navegador.';
    }
    if (el.contexto) el.contexto.textContent = 'Recurso indisponível.';
    return;
  }

  var estado = {
    tipo: 'todos',
    buscaParoquia: '',
    faixaHorario: 'todos',
    periodo: 'todos',
    modo: 'area',
    rotuloArea: INICIO.rotulo,
    foraDoBrasil: false,
    igrejas: [],
    clusters: [],
    usuario: null,
    usuarioId: null,
    selecionadaId: null,
    expandidaId: null,
    fallback: null,
    carregando: false,
    seq: 0,
    movimentoProgramatico: false,
    ignorarMovimentoAte: 0
  };

  var timerCarga = null;
  var timerSugestoes = null;
  var timerFiltroLocal = null;
  var seqSugestoes = 0;
  var seqCidade = 0;
  var cacheVisiveisFonte = null;
  var cacheVisiveisChave = '';
  var cacheVisiveis = [];
  var cacheAgendaChave = '';
  var cacheAgenda = Object.create(null);
  var consultaMovimento = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  var instanciaRegistro = null;
  var instanciaPedido = null;

  function movimentoReduzido() {
    return !!(consultaMovimento && consultaMovimento.matches);
  }

  function carregarUsuarioId() {
    if (!auth || !auth.auth || typeof auth.auth.getSession !== 'function') return Promise.resolve(null);
    return auth.auth.getSession().then(function (resultado) {
      var sessao = resultado && resultado.data ? resultado.data.session : null;
      return sessao && sessao.user ? sessao.user.id : null;
    }, function () { return null; });
  }

  /* ---------- utilidades ---------- */

  function criar(tag, classe, texto) {
    var no = document.createElement(tag);
    if (classe) no.className = classe;
    if (texto !== undefined && texto !== null) no.textContent = texto;
    return no;
  }

  function criarIcone(classeIcone) {
    var i = document.createElement('i');
    i.className = 'fa-solid ' + classeIcone;
    i.setAttribute('aria-hidden', 'true');
    return i;
  }

  function urlSegura(valor) {
    if (typeof valor !== 'string') return null;
    var limpa = valor.trim();
    return /^https?:\/\//i.test(limpa) ? limpa : null;
  }

  function pad2(n) {
    return (n < 10 ? '0' : '') + n;
  }

  function formatarDataCurta(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ''));
    return m ? m[3] + '/' + m[2] : '';
  }

  function formatarDataIso(valor) {
    if (!valor) return '';
    var d = new Date(valor);
    if (isNaN(d.getTime())) return '';
    try {
      return new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric' }).format(d);
    } catch (e) {
      return pad2(d.getDate()) + '/' + pad2(d.getMonth() + 1) + '/' + d.getFullYear();
    }
  }

  function formatarQuando(proxima) {
    var dia = proxima.rotuloDia || '';
    if (dia !== 'Hoje' && dia !== 'Amanhã') {
      var curta = formatarDataCurta(proxima.data);
      if (curta) dia += ' (' + curta + ')';
    }
    var hora = proxima.hora + (proxima.fim ? '–' + proxima.fim : '');
    return dia + ' às ' + hora;
  }

  function rotuloMinusculo(tipo) {
    return Core.rotuloTipo(tipo).toLowerCase();
  }

  function enderecoTexto(igreja) {
    var partes = [];
    if (igreja.address) partes.push(String(igreja.address).trim());
    var cidade = [igreja.city, igreja.region].filter(Boolean).join(' / ');
    if (cidade) partes.push(cidade);
    return partes.length ? partes.join(' — ') : 'Endereço não informado';
  }

  function formatarContagem(n) {
    try {
      return new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 }).format(n);
    } catch (e) {
      return n >= 1000 ? String(Math.round(n / 100) / 10).replace('.', ',') + ' mil' : String(n);
    }
  }

  function textoComunidade(igreja) {
    return (igreja.communityKind === 'chapel' ? 'Capela' : 'Paróquia') + ' cadastrada pela comunidade';
  }

  /* ---------- estado do mapa ---------- */

  var mapa = L.map(el.mapa, {
    center: [INICIO.lat, INICIO.lng],
    zoom: INICIO.zoom,
    minZoom: 3,
    maxZoom: 18,
    zoomControl: true,
    attributionControl: true
  });

  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors'
  }).addTo(mapa);

  var camadaIgrejas = L.markerClusterGroup({
    showCoverageOnHover: false,
    maxClusterRadius: 55,
    spiderfyOnMaxZoom: true,
    disableClusteringAtZoom: 17,
    chunkedLoading: true
  });
  var camadaClusters = L.layerGroup();
  var camadaUsuario = L.layerGroup();
  var marcadores = {};

  camadaIgrejas.addTo(mapa);
  camadaClusters.addTo(mapa);
  camadaUsuario.addTo(mapa);

  var ICONE_IGREJA = L.divIcon({
    className: 'paroquias-marcador',
    html: '<span class="paroquias-marcador-pin"><i class="fa-solid fa-church" aria-hidden="true"></i></span>',
    iconSize: [32, 32],
    iconAnchor: [16, 16],
    popupAnchor: [0, -18]
  });

  var ICONE_USUARIO = L.divIcon({
    className: 'paroquias-usuario',
    html: '<span class="paroquias-usuario-ponto"></span>',
    iconSize: [22, 22],
    iconAnchor: [11, 11]
  });

  function iconeCluster(count) {
    return L.divIcon({
      className: 'paroquias-cluster',
      html: '<span>' + formatarContagem(count) + '</span>',
      iconSize: [40, 40],
      iconAnchor: [20, 20]
    });
  }

  function moverMapa(fn) {
    estado.movimentoProgramatico = true;
    estado.ignorarMovimentoAte = Math.max(estado.ignorarMovimentoAte, Date.now() + JANELA_IGNORAR_MS);
    try {
      fn();
    } finally {
      estado.movimentoProgramatico = false;
    }
  }

  /* ---------- mensagens ---------- */

  function definirStatus(texto) {
    el.status.textContent = texto || '';
  }

  function mostrarAviso(texto) {
    if (texto) {
      el.aviso.textContent = texto;
      el.aviso.hidden = false;
    } else {
      el.aviso.textContent = '';
      el.aviso.hidden = true;
    }
  }

  function definirCarregando(carregando, mensagem) {
    estado.carregando = !!carregando;
    el.lista.setAttribute('aria-busy', carregando ? 'true' : 'false');
    definirStatus(mensagem || '');
  }

  /* ---------- filtros e dados ---------- */

  function tipoApi() {
    return estado.tipo === 'todos' ? undefined : estado.tipo;
  }

  function igrejaAtendeTipo(igreja) {
    if (estado.tipo === 'todos') return true;
    return Array.isArray(igreja.services) && igreja.services.some(function (servico) {
      return servico && servico.kind === estado.tipo;
    });
  }

  function normalizarBusca(valor) {
    return String(valor || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  }

  function filtrosLocaisAtivos() {
    return !!(normalizarBusca(estado.buscaParoquia) || estado.faixaHorario !== 'todos' || estado.periodo !== 'todos');
  }

  function agendaParaFiltros(igreja) {
    var hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
    var chave = [estado.faixaHorario, estado.periodo, hoje, estado.tipo].join('|');
    if (chave !== cacheAgendaChave) {
      cacheAgendaChave = chave;
      cacheAgenda = Object.create(null);
    }
    var id = String(igreja.id);
    if (Object.prototype.hasOwnProperty.call(cacheAgenda, id)) return cacheAgenda[id] || null;

    var agora = new Date();
    var dias = estado.periodo === 'hoje' ? 1 : estado.periodo === 'amanha' ? 2 : estado.periodo === '7dias' ? 7 : 30;
    var resultado = Core.expandirHorarios(igreja, agora, dias);
    var partesHora = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(agora);
    var horaAtual = parseInt(partesHora.find(function (parte) { return parte.type === 'hour'; }).value, 10);
    var minutoAtual = parseInt(partesHora.find(function (parte) { return parte.type === 'minute'; }).value, 10);
    var minutosAtuais = horaAtual * 60 + minutoAtual;
    var proxima = null;
    for (var i = 0; i < resultado.dias.length && !proxima; i++) {
      if (estado.periodo === 'amanha' && i !== 1) continue;
      var dia = resultado.dias[i];
      for (var j = 0; j < dia.itens.length; j++) {
        var item = dia.itens[j];
        if (estado.tipo !== 'todos' && item.tipo !== estado.tipo) continue;
        var hora = parseInt(String(item.hora || '').split(':')[0], 10);
        var minuto = parseInt(String(item.hora || '').split(':')[1], 10);
        if (!isFinite(hora) || !isFinite(minuto)) continue;
        if (i === 0 && hora * 60 + minuto < minutosAtuais) continue;
        if (estado.faixaHorario === 'madrugada' && !(hora >= 0 && hora < 6)) continue;
        if (estado.faixaHorario === 'manha' && !(hora >= 6 && hora < 12)) continue;
        if (estado.faixaHorario === 'tarde' && !(hora >= 12 && hora < 18)) continue;
        if (estado.faixaHorario === 'noite' && !(hora >= 18 && hora < 24)) continue;
        proxima = Object.assign({ data: dia.data, rotuloDia: dia.rotulo }, item);
        break;
      }
    }
    cacheAgenda[id] = proxima || false;
    return proxima;
  }

  function obterProximaCelebracao(igreja) {
    if (estado.faixaHorario !== 'todos' || estado.periodo !== 'todos') return agendaParaFiltros(igreja);
    return Core.proximaCelebracao(igreja, new Date(), estado.tipo === 'todos' ? null : estado.tipo);
  }

  function igrejasVisiveis() {
    var busca = normalizarBusca(estado.buscaParoquia);
    var chave = [busca, estado.faixaHorario, estado.periodo, estado.tipo].join('|');
    if (cacheVisiveisFonte === estado.igrejas && cacheVisiveisChave === chave) return cacheVisiveis;
    cacheVisiveisFonte = estado.igrejas;
    cacheVisiveisChave = chave;
    cacheVisiveis = estado.igrejas.filter(function (igreja) {
      if (busca && !normalizarBusca(igreja.name).includes(busca)) return false;
      if ((estado.faixaHorario !== 'todos' || estado.periodo !== 'todos') && !agendaParaFiltros(igreja)) return false;
      return true;
    });
    return cacheVisiveis;
  }

  function igrejaPorId(id) {
    id = String(id);
    for (var i = 0; i < estado.igrejas.length; i++) {
      if (String(estado.igrejas[i].id) === id) return estado.igrejas[i];
    }
    return null;
  }

  function distanciaDa(igreja) {
    if (typeof igreja.distanceKm === 'number' && isFinite(igreja.distanceKm)) return igreja.distanceKm;
    if (estado.usuario && typeof igreja.lat === 'number' && typeof igreja.lng === 'number') {
      return Core.distanciaKm(estado.usuario.lat, estado.usuario.lng, igreja.lat, igreja.lng);
    }
    return null;
  }

  function normalizarClusters(lista) {
    if (!Array.isArray(lista)) return [];
    return lista.map(function (c) {
      if (!c) return null;
      var lat = Number(c.lat);
      var lng = Number(c.lng);
      var count = Number(c.count);
      if (!isFinite(lat) || !isFinite(lng) || !isFinite(count) || count <= 0) return null;
      return { lat: lat, lng: lng, count: count };
    }).filter(Boolean);
  }

  function limitesVisiveis() {
    var b = mapa.getBounds();
    var oeste = Math.max(b.getWest(), BRASIL_LIMITES.oeste);
    var leste = Math.min(b.getEast(), BRASIL_LIMITES.leste);
    var sul = Math.max(b.getSouth(), BRASIL_LIMITES.sul);
    var norte = Math.min(b.getNorth(), BRASIL_LIMITES.norte);
    if (oeste >= leste || sul >= norte) return null;
    return { oeste: oeste, sul: sul, leste: leste, norte: norte };
  }

  function aplicarResultados(igrejas, clusters) {
    var lista = (Array.isArray(igrejas) ? igrejas : []).filter(function (ig) {
      return ig && typeof ig === 'object' && igrejaAtendeTipo(ig);
    });
    estado.igrejas = lista;
    estado.clusters = normalizarClusters(clusters);
    estado.foraDoBrasil = false;
    if (estado.selecionadaId && !igrejaPorId(estado.selecionadaId)) estado.selecionadaId = null;
    if (estado.expandidaId && !igrejaPorId(estado.expandidaId)) estado.expandidaId = null;
    renderizarMapa();
    renderizarLista();
  }

  function carregarArea() {
    if (timerCarga) {
      clearTimeout(timerCarga);
      timerCarga = null;
    }
    estado.modo = 'area';
    mostrarAviso('');
    var limites = limitesVisiveis();
    if (!limites) {
      estado.seq++;
      estado.igrejas = [];
      estado.clusters = [];
      estado.foraDoBrasil = true;
      estado.selecionadaId = null;
      definirCarregando(false, '');
      renderizarMapa();
      renderizarLista();
      return Promise.resolve();
    }
    var seq = ++estado.seq;
    definirCarregando(true, 'Carregando paróquias…');
    return Dados.buscarPorArea(limites, { tipo: tipoApi(), limite: LIMITE_AREA }).then(function (resultado) {
      if (seq !== estado.seq) return;
      definirCarregando(false, '');
      var igrejas = Comunidade ? Comunidade.comporIgrejas(resultado.igrejas, Comunidade.listar(), { limites: limites }) : resultado.igrejas;
      aplicarResultados(igrejas, resultado.clusters);
    }, function () {
      if (seq !== estado.seq) return;
      tratarFalha(seq, '');
    });
  }

  function carregarPerto(usuario) {
    if (timerCarga) {
      clearTimeout(timerCarga);
      timerCarga = null;
    }
    estado.modo = 'perto';
    estado.rotuloArea = null;
    mostrarAviso('');
    var seq = ++estado.seq;
    definirCarregando(true, 'Buscando paróquias próximas de você…');
    return Dados.buscarPerto(usuario.lat, usuario.lng, { tipo: tipoApi(), raioKm: RAIO_PERTO_KM, limite: LIMITE_PERTO }).then(function (lista) {
      if (seq !== estado.seq) return;
      definirCarregando(false, '');
      var igrejas = Comunidade ? Comunidade.comporIgrejas(lista, Comunidade.listar(), { usuario: usuario, raioKm: RAIO_PERTO_KM }) : lista;
      aplicarResultados(igrejas, []);
      if (!estado.igrejas.length) {
        definirStatus('Nenhuma paróquia encontrada num raio de ' + RAIO_PERTO_KM + ' km. Navegue pelo mapa ou busque outra cidade.');
      }
    }, function () {
      if (seq !== estado.seq) return;
      tratarFalha(seq, '');
    });
  }

  function tratarFalha(seq, mensagem) {
    function finalizar(fb) {
      if (seq !== estado.seq) return;
      definirCarregando(false, '');
      if (!fb) {
        estado.igrejas = [];
        estado.clusters = [];
        estado.foraDoBrasil = false;
        mostrarAviso(mensagem || 'Não foi possível carregar as paróquias agora. Verifique sua conexão e tente novamente.');
        renderizarMapa();
        renderizarLista();
        return;
      }
      estado.modo = 'area';
      estado.rotuloArea = 'região de São José do Rio Preto (dados salvos)';
      mostrarAviso('Sem conexão com o serviço de horários. Mostrando paróquias salvas da região de São José do Rio Preto.');
      var lim = limitesVisiveis();
      var igrejas = lim && Comunidade
        ? Comunidade.comporIgrejas(fb.igrejas || [], Comunidade.listar(), { limites: lim })
        : (fb.igrejas || []);
      aplicarResultados(igrejas, []);
    }
    if (estado.fallback) {
      finalizar(estado.fallback);
      return;
    }
    Dados.carregarFallback().then(function (fb) {
      estado.fallback = fb;
      finalizar(fb);
    }, function () {
      finalizar(null);
    });
  }

  function agendarCargaArea() {
    if (timerCarga) clearTimeout(timerCarga);
    timerCarga = setTimeout(function () {
      timerCarga = null;
      carregarArea();
    }, 350);
  }

  function recarregarComFiltro() {
    if (estado.modo === 'perto' && estado.usuario) {
      carregarPerto(estado.usuario);
      return;
    }
    carregarArea();
  }

  /* ---------- mapa: desenho ---------- */

  function conteudoPopup(igreja) {
    var caixa = criar('div', 'paroquias-popup');
    caixa.appendChild(criar('strong', 'paroquias-popup-nome', igreja.name || 'Paróquia'));
    caixa.appendChild(criar('span', 'paroquias-popup-endereco', enderecoTexto(igreja)));
    if (igreja.community) {
      caixa.appendChild(criar('span', 'paroquias-popup-comunidade', textoComunidade(igreja)));
    }
    var proxima = obterProximaCelebracao(igreja);
    var texto;
    if (proxima) {
      var rotulo = estado.tipo === 'todos' ? 'celebração' : rotuloMinusculo(estado.tipo);
      texto = 'Próxima ' + rotulo + ': ' + formatarQuando(proxima);
    } else {
      texto = estado.tipo === 'todos'
        ? 'Sem horários previstos para os próximos dias.'
        : 'Sem ' + rotuloMinusculo(estado.tipo) + ' prevista para os próximos dias.';
    }
    caixa.appendChild(criar('span', 'paroquias-popup-proxima', texto));
    var botao = criar('button', 'paroquias-popup-acao', 'Ver horários');
    botao.type = 'button';
    botao.setAttribute('data-acao', 'abrir');
    botao.setAttribute('data-id', String(igreja.id));
    caixa.appendChild(botao);
    return caixa;
  }

  function atualizarMarcadorUsuario() {
    camadaUsuario.clearLayers();
    if (!estado.usuario) return;
    L.marker([estado.usuario.lat, estado.usuario.lng], {
      icon: ICONE_USUARIO,
      interactive: false,
      keyboard: false,
      zIndexOffset: 1000
    }).addTo(camadaUsuario);
  }

  function atualizarMarcadoresSelecionados() {
    Object.keys(marcadores).forEach(function (id) {
      var marcador = marcadores[id];
      var elemento = marcador.getElement ? marcador.getElement() : null;
      if (elemento) {
        elemento.setAttribute('data-selecionado', id === estado.selecionadaId ? 'true' : 'false');
      }
      marcador.setZIndexOffset(id === estado.selecionadaId ? 1000 : 0);
    });
  }

  function renderizarMapa() {
    camadaIgrejas.clearLayers();
    camadaClusters.clearLayers();
    marcadores = {};

    igrejasVisiveis().forEach(function (igreja) {
      if (typeof igreja.lat !== 'number' || typeof igreja.lng !== 'number') return;
      if (!isFinite(igreja.lat) || !isFinite(igreja.lng)) return;
      var id = String(igreja.id);
      var marcador = L.marker([igreja.lat, igreja.lng], {
        icon: ICONE_IGREJA,
        title: igreja.name || 'Paróquia',
        keyboard: true,
        riseOnHover: true
      });
      marcador.bindPopup(function () { return conteudoPopup(igreja); }, { maxWidth: 280, minWidth: 220 });
      marcador.on('click', function () {
        estado.ignorarMovimentoAte = Math.max(estado.ignorarMovimentoAte, Date.now() + JANELA_IGNORAR_MS);
        selecionarIgreja(id, { rolarLista: true });
      });
      camadaIgrejas.addLayer(marcador);
      marcadores[id] = marcador;
    });

    if (!filtrosLocaisAtivos()) estado.clusters.forEach(function (cluster) {
      var marcador = L.marker([cluster.lat, cluster.lng], {
        icon: iconeCluster(cluster.count),
        title: formatarContagem(cluster.count) + ' paróquias nesta região — clique para aproximar',
        keyboard: true,
        zIndexOffset: 500
      });
      marcador.on('click', function () {
        moverMapa(function () {
          mapa.setView([cluster.lat, cluster.lng], Math.min(mapa.getZoom() + 3, 15), { animate: false });
        });
        estado.rotuloArea = null;
        carregarArea();
      });
      camadaClusters.addLayer(marcador);
    });

    atualizarMarcadorUsuario();
    atualizarMarcadoresSelecionados();
  }

  /* ---------- seleção ---------- */

  function cardPorId(id) {
    id = String(id);
    var cards = el.lista.querySelectorAll('.paroquias-card');
    for (var i = 0; i < cards.length; i++) {
      if (cards[i].getAttribute('data-id') === id) return cards[i];
    }
    return null;
  }

  function atualizarSelecaoNaLista() {
    var cards = el.lista.querySelectorAll('.paroquias-card');
    for (var i = 0; i < cards.length; i++) {
      var id = cards[i].getAttribute('data-id');
      if (id === estado.selecionadaId) cards[i].setAttribute('data-selecionado', 'true');
      else cards[i].removeAttribute('data-selecionado');
    }
  }

  function selecionarIgreja(id, opcoes) {
    opcoes = opcoes || {};
    id = String(id);
    var igreja = igrejaPorId(id);
    if (!igreja) return;
    estado.selecionadaId = id;
    atualizarMarcadoresSelecionados();
    atualizarSelecaoNaLista();

    var temCoords = typeof igreja.lat === 'number' && typeof igreja.lng === 'number';
    if (temCoords && opcoes.centralizar) {
      var alvo = [igreja.lat, igreja.lng];
      if (!mapa.getBounds().contains(alvo) || mapa.getZoom() < 17) {
        moverMapa(function () {
          mapa.setView(alvo, Math.max(mapa.getZoom(), 17), { animate: false });
        });
      }
    }
    if (opcoes.expandir && estado.expandidaId !== id) alternarDetalhe(id);
    if (opcoes.abrirPopup) {
      var marcador = marcadores[id];
      if (marcador) {
        estado.ignorarMovimentoAte = Math.max(estado.ignorarMovimentoAte, Date.now() + JANELA_IGNORAR_MS);
        marcador.openPopup();
      }
    }
    if (opcoes.rolarLista) {
      var card = cardPorId(id);
      if (card) {
        card.scrollIntoView({ block: 'nearest', behavior: movimentoReduzido() ? 'auto' : 'smooth' });
        try {
          card.focus({ preventScroll: true });
        } catch (e) {
          card.focus();
        }
      }
    }
  }

  /* ---------- lista ---------- */

  function textoContexto(total) {
    var rotulo;
    if (estado.modo === 'perto') rotulo = 'num raio de ' + RAIO_PERTO_KM + ' km';
    else if (estado.rotuloArea === 'Brasil') rotulo = 'no Brasil';
    else if (estado.rotuloArea) rotulo = 'em ' + estado.rotuloArea;
    else rotulo = 'na área do mapa';
    var nome = total === 1 ? 'paróquia' : 'paróquias';
    var sufixo = estado.tipo === 'todos' ? '' : ' com horários de ' + rotuloMinusculo(estado.tipo);
    if (filtrosLocaisAtivos()) sufixo += ' com os filtros aplicados';
    return total + ' ' + nome + ' ' + rotulo + sufixo;
  }

  function textoVazio() {
    if (estado.modo === 'perto') {
      return 'Nenhuma paróquia encontrada num raio de ' + RAIO_PERTO_KM + ' km com os filtros atuais. Navegue pelo mapa ou busque outra cidade.';
    }
    return 'Nenhuma paróquia encontrada nesta área com os filtros atuais. Afaste o mapa ou busque outra cidade.';
  }

  function renderizarLista() {
    var lista = igrejasVisiveis().slice();
    var temDistancia = lista.some(function (ig) { return distanciaDa(ig) !== null; });
    if (temDistancia) {
      lista.sort(function (a, b) {
        var da = distanciaDa(a);
        var db = distanciaDa(b);
        return (da === null ? Infinity : da) - (db === null ? Infinity : db);
      });
    } else {
      lista.sort(function (a, b) {
        return String(a.name || '').localeCompare(String(b.name || ''), 'pt-BR');
      });
    }

    if (estado.foraDoBrasil) {
      el.contexto.textContent = 'O mapa está fora do Brasil. Aproxime o mapa ou use a busca por cidade.';
    } else {
      el.contexto.textContent = textoContexto(lista.length);
    }

    el.lista.textContent = '';
    if (!lista.length) {
      el.lista.appendChild(criar('p', 'paroquias-vazio', estado.foraDoBrasil ? 'Nenhuma paróquia para mostrar.' : textoVazio()));
      return;
    }
    var fragmento = document.createDocumentFragment();
    lista.forEach(function (igreja) {
      fragmento.appendChild(criarCartao(igreja));
    });
    el.lista.appendChild(fragmento);
  }

  function botaoAcao(icone, texto) {
    var botao = criar('button', 'paroquias-acao');
    botao.type = 'button';
    botao.appendChild(criarIcone(icone));
    botao.appendChild(criar('span', '', texto));
    return botao;
  }

  function criarCartao(igreja) {
    var id = String(igreja.id);
    var card = criar('article', 'paroquias-card');
    card.setAttribute('data-id', id);
    card.setAttribute('tabindex', '-1');
    card.setAttribute('aria-label', igreja.name || 'Paróquia');
    if (estado.selecionadaId === id) card.setAttribute('data-selecionado', 'true');

    card.appendChild(criar('h3', 'paroquias-card-nome', igreja.name || 'Paróquia'));
    card.appendChild(criar('p', 'paroquias-card-endereco', enderecoTexto(igreja)));

    var meta = criar('div', 'paroquias-card-meta');
    var distancia = distanciaDa(igreja);
    if (distancia !== null && isFinite(distancia)) {
      var itemDistancia = criar('span');
      itemDistancia.appendChild(criarIcone('fa-location-arrow'));
      itemDistancia.appendChild(criar('span', '', Core.formatarDistancia(distancia)));
      meta.appendChild(itemDistancia);
    }
    if (igreja.hasStructuredSchedule) {
      var itemEstruturado = criar('span');
      itemEstruturado.appendChild(criarIcone('fa-calendar-check'));
      itemEstruturado.appendChild(criar('span', '', 'Horários estruturados'));
      meta.appendChild(itemEstruturado);
    } else if (Array.isArray(igreja.texts) && igreja.texts.length) {
      var itemTexto = criar('span');
      itemTexto.appendChild(criarIcone('fa-note-sticky'));
      itemTexto.appendChild(criar('span', '', 'Horários em texto'));
      meta.appendChild(itemTexto);
    }
    if (igreja.community) {
      var selo = criar('span', 'paroquias-card-selo-comunidade');
      selo.appendChild(criarIcone('fa-users'));
      selo.appendChild(criar('span', '', textoComunidade(igreja)));
      meta.appendChild(selo);
    }
    if (meta.childNodes.length) card.appendChild(meta);

    var proxima = obterProximaCelebracao(igreja);
    var pProxima = criar('p', 'paroquias-card-proxima');
    if (proxima) {
      var rotulo = estado.tipo === 'todos' ? 'celebração' : rotuloMinusculo(estado.tipo);
      pProxima.appendChild(document.createTextNode('Próxima ' + rotulo + ': '));
      pProxima.appendChild(criar('strong', '', formatarQuando(proxima)));
      if (proxima.nota) pProxima.appendChild(criar('span', 'paroquias-detalhe-nota', ' — ' + proxima.nota));
    } else {
      pProxima.textContent = estado.tipo === 'todos'
        ? 'Sem horários previstos para os próximos dias.'
        : 'Sem ' + rotuloMinusculo(estado.tipo) + ' prevista para os próximos dias.';
    }
    card.appendChild(pProxima);

    var acoes = criar('div', 'paroquias-card-acoes');
    var btnHorarios = botaoAcao('fa-clock', 'Horários');
    btnHorarios.setAttribute('data-acao', 'horarios');
    btnHorarios.setAttribute('aria-controls', 'detalhe-' + id);
    var expandido = estado.expandidaId === id;
    btnHorarios.setAttribute('aria-expanded', expandido ? 'true' : 'false');
    btnHorarios.addEventListener('click', function () { alternarDetalhe(id); });
    acoes.appendChild(btnHorarios);

    if (typeof igreja.lat === 'number' && typeof igreja.lng === 'number') {
      var btnMapa = botaoAcao('fa-map-location-dot', 'Ver no mapa');
      btnMapa.setAttribute('data-acao', 'mapa');
      btnMapa.addEventListener('click', function () {
        selecionarIgreja(id, { abrirPopup: true, centralizar: true });
      });
      acoes.appendChild(btnMapa);
    }

    var site = urlSegura(igreja.url);
    if (site) {
      var link = criar('a', 'paroquias-acao');
      link.href = site;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.appendChild(criarIcone('fa-arrow-up-right-from-square'));
      link.appendChild(criar('span', '', 'Site'));
      link.setAttribute('aria-label', 'Site da paróquia (abre em nova aba)');
      acoes.appendChild(link);
    }

    if (igreja.community && Comunidade && typeof Comunidade.podeEditar === 'function' &&
      Comunidade.podeEditar(igreja, estado.usuarioId)) {
      var btnEditar = botaoAcao('fa-pen', 'Editar');
      btnEditar.setAttribute('data-acao', 'editar');
      btnEditar.addEventListener('click', function () {
        if (instanciaRegistro && typeof instanciaRegistro.abrirEdicao === 'function') {
          instanciaRegistro.abrirEdicao(igreja);
        }
      });
      acoes.appendChild(btnEditar);
    }

    if (!igreja.community && Pedido) {
      var btnSolicitar = botaoAcao('fa-comment-dots', 'Solicitar atualização');
      btnSolicitar.setAttribute('data-acao', 'solicitar');
      btnSolicitar.addEventListener('click', function () {
        if (instanciaPedido && typeof instanciaPedido.abrir === 'function') {
          instanciaPedido.abrir(igreja);
        }
      });
      acoes.appendChild(btnSolicitar);
    }
    card.appendChild(acoes);

    var detalhe = criar('div', 'paroquias-detalhe');
    detalhe.id = 'detalhe-' + id;
    detalhe.hidden = !expandido;
    if (expandido) preencherDetalhe(detalhe, igreja);
    card.appendChild(detalhe);

    return card;
  }

  function alternarDetalhe(id) {
    id = String(id);
    var card = cardPorId(id);
    var igreja = igrejaPorId(id);
    if (!card || !igreja) return;
    var detalhe = card.querySelector('.paroquias-detalhe');
    var botao = card.querySelector('[data-acao="horarios"]');
    if (!detalhe || !botao) return;

    var abrir = estado.expandidaId !== id;
    if (estado.expandidaId && estado.expandidaId !== id) {
      var anterior = cardPorId(estado.expandidaId);
      if (anterior) {
        var detalheAnterior = anterior.querySelector('.paroquias-detalhe');
        var botaoAnterior = anterior.querySelector('[data-acao="horarios"]');
        if (detalheAnterior) detalheAnterior.hidden = true;
        if (botaoAnterior) botaoAnterior.setAttribute('aria-expanded', 'false');
      }
    }
    estado.expandidaId = abrir ? id : null;
    botao.setAttribute('aria-expanded', abrir ? 'true' : 'false');
    if (abrir) {
      if (!detalhe.firstChild) preencherDetalhe(detalhe, igreja);
      detalhe.hidden = false;
    } else {
      detalhe.hidden = true;
    }
  }

  function textoCelebracaoPalavra(valor) {
    if (valor === 'always') return 'Celebração da Palavra (sem Eucaristia)';
    if (valor === 'sometimes') return 'Pode ser Celebração da Palavra';
    return '';
  }

  function preencherDetalhe(detalhe, igreja) {
    detalhe.textContent = '';
    var resultado = Core.expandirHorarios(igreja, new Date(), DIAS_DETALHE);
    var temHorario = false;

    resultado.dias.forEach(function (dia) {
      if (!dia.itens.length) return;
      temHorario = true;
      var bloco = criar('div', 'paroquias-detalhe-dia');
      var rotuloDia = dia.rotulo + (formatarDataCurta(dia.data) ? ' · ' + formatarDataCurta(dia.data) : '');
      bloco.appendChild(criar('h4', '', rotuloDia));
      var lista = criar('ul', 'paroquias-detalhe-lista');
      dia.itens.forEach(function (item) {
        var li = criar('li', 'paroquias-detalhe-item');
        li.appendChild(criar('span', 'paroquias-badge', item.rotuloTipo));
        li.appendChild(criar('span', 'paroquias-detalhe-hora', item.hora + (item.fim ? '–' + item.fim : '')));
        var notas = [];
        if (item.nota) notas.push(item.nota);
        if (item.local) notas.push('Local: ' + item.local);
        var palavra = textoCelebracaoPalavra(item.celebracaoPalavra);
        if (palavra) notas.push(palavra);
        if (notas.length) li.appendChild(criar('span', 'paroquias-detalhe-nota', notas.join(' · ')));
        lista.appendChild(li);
      });
      bloco.appendChild(lista);
      detalhe.appendChild(bloco);
    });

    if (!temHorario) {
      detalhe.appendChild(criar('p', 'paroquias-detalhe-vazio', 'Nenhum horário previsto para os próximos ' + DIAS_DETALHE + ' dias.'));
    }

    var textos = Array.isArray(igreja.texts) ? igreja.texts : [];
    textos.forEach(function (texto) {
      if (!texto || !texto.rawText) return;
      var bloco = criar('div', 'paroquias-detalhe-texto');
      var titulo = 'Horários informados pela paróquia';
      if (igreja.community && texto.kind === 'outros') titulo = 'Observações';
      else if (texto.kind && Core.rotuloTipo(texto.kind) !== 'Outros') titulo = Core.rotuloTipo(texto.kind) + ' — horários informados pela paróquia';
      bloco.appendChild(criar('span', 'paroquias-detalhe-texto-titulo', titulo));
      bloco.appendChild(document.createTextNode(texto.rawText));
      detalhe.appendChild(bloco);
    });

    if (!temHorario && !textos.some(function (texto) { return texto && texto.rawText; })) {
      detalhe.appendChild(criar('p', 'paroquias-detalhe-aviso', igreja.community
        ? 'Esta paróquia ainda não tem horários cadastrados.'
        : 'Esta paróquia ainda não tem horários cadastrados na base do Ember.'));
    }

    var verificacao = criar('p', 'paroquias-detalhe-verificacao');
    if (igreja.community) {
      var criadoEm = formatarDataIso(igreja.createdAt);
      verificacao.textContent = 'Registro feito por um usuário da comunidade' + (criadoEm ? ' em ' + criadoEm : '') + '. Confirme os horários com a paróquia.';
      detalhe.appendChild(verificacao);
      return;
    }
    verificacao.appendChild(document.createTextNode('Horários reunidos por '));
    var linkEmber = criar('a', '', 'Ember — Horários de Missa');
    linkEmber.href = 'https://ember.dpgu.me';
    linkEmber.target = '_blank';
    linkEmber.rel = 'noopener noreferrer';
    verificacao.appendChild(linkEmber);
    var verificado = formatarDataIso(igreja.lastVerifiedAt);
    if (verificado) verificacao.appendChild(document.createTextNode(' · verificado em ' + verificado));
    var site = urlSegura(igreja.url);
    if (site) {
      verificacao.appendChild(document.createTextNode(' · '));
      var linkSite = criar('a', '', 'Site da paróquia');
      linkSite.href = site;
      linkSite.target = '_blank';
      linkSite.rel = 'noopener noreferrer';
      verificacao.appendChild(linkSite);
    }
    verificacao.appendChild(document.createTextNode('. Confirme sempre com a paróquia.'));
    detalhe.appendChild(verificacao);
  }

  /* ---------- busca por cidade ---------- */

  function esconderSugestoes() {
    el.sugestoes.hidden = true;
    el.sugestoes.textContent = '';
  }

  function mostrarSugestoes(cidades) {
    el.sugestoes.textContent = '';
    if (!cidades.length) {
      el.sugestoes.hidden = true;
      return;
    }
    cidades.slice(0, 5).forEach(function (cidade) {
      var li = document.createElement('li');
      var botao = criar('button', '', cidade.nome);
      botao.type = 'button';
      botao.addEventListener('click', function () { escolherCidade(cidade); });
      li.appendChild(botao);
      el.sugestoes.appendChild(li);
    });
    el.sugestoes.hidden = false;
  }

  function escolherCidade(cidade) {
    if (!cidade) return;
    var curto = String(cidade.nome || '').split(',')[0].trim() || 'cidade escolhida';
    el.inputCidade.value = curto;
    esconderSugestoes();
    estado.rotuloArea = curto;
    definirStatus('');
    if (cidade.caixa) {
      moverMapa(function () {
        mapa.fitBounds([[cidade.caixa.sul, cidade.caixa.oeste], [cidade.caixa.norte, cidade.caixa.leste]], { animate: false, maxZoom: 13 });
      });
    } else {
      moverMapa(function () {
        mapa.setView([cidade.lat, cidade.lng], 12, { animate: false });
      });
    }
    carregarArea();
  }

  el.inputCidade.addEventListener('input', function () {
    if (timerSugestoes) clearTimeout(timerSugestoes);
    var texto = el.inputCidade.value.trim();
    if (texto.length < 3) {
      seqSugestoes++;
      esconderSugestoes();
      return;
    }
    timerSugestoes = setTimeout(function () {
      var seq = ++seqSugestoes;
      Dados.buscarCidade(texto).then(function (cidades) {
        if (seq !== seqSugestoes) return;
        if (el.inputCidade.value.trim() !== texto) return;
        mostrarSugestoes(cidades || []);
      }, function () {
        if (seq !== seqSugestoes) return;
        esconderSugestoes();
      });
    }, 450);
  });

  el.inputCidade.addEventListener('keydown', function (evento) {
    if (evento.key === 'Escape') esconderSugestoes();
  });

  document.addEventListener('click', function (evento) {
    if (el.sugestoes.hidden) return;
    if (el.sugestoes.contains(evento.target) || evento.target === el.inputCidade) return;
    esconderSugestoes();
  });

  el.formBusca.addEventListener('submit', function (evento) {
    evento.preventDefault();
    var texto = el.inputCidade.value.trim();
    if (!texto) {
      definirStatus('Digite o nome de uma cidade.');
      el.inputCidade.focus();
      return;
    }
    esconderSugestoes();
    var seq = ++seqCidade;
    definirStatus('Buscando cidade…');
    el.btnBuscar.disabled = true;
    Dados.buscarCidade(texto).then(function (cidades) {
      if (seq !== seqCidade) return;
      el.btnBuscar.disabled = false;
      if (!cidades || !cidades.length) {
        definirStatus('Cidade não encontrada. Tente outro nome ou navegue pelo mapa.');
        return;
      }
      escolherCidade(cidades[0]);
    }, function () {
      if (seq !== seqCidade) return;
      el.btnBuscar.disabled = false;
      definirStatus('Não foi possível buscar a cidade agora. Tente novamente ou navegue pelo mapa.');
    });
  });

  /* ---------- geolocalização ---------- */

  function obterLocalizacao() {
    return new Promise(function (resolve, reject) {
      if (!navigator.geolocation) {
        reject({ semSuporte: true });
        return;
      }
      navigator.geolocation.getCurrentPosition(function (posicao) {
        resolve({ lat: posicao.coords.latitude, lng: posicao.coords.longitude });
      }, function (erro) {
        reject({ codigo: erro && erro.code });
      }, { enableHighAccuracy: false, timeout: 12000, maximumAge: 300000 });
    });
  }

  function mensagemGeolocalizacao(erro) {
    if (!erro || erro.semSuporte) return 'Seu navegador não permite obter a localização. Busque pela cidade ou navegue pelo mapa.';
    if (erro.codigo === 1) return 'Permissão de localização negada. Busque pela cidade ou navegue pelo mapa.';
    if (erro.codigo === 2) return 'Localização indisponível no momento. Tente novamente ou busque pela cidade.';
    if (erro.codigo === 3) return 'Não foi possível obter sua localização a tempo. Tente novamente ou busque pela cidade.';
    return 'Não foi possível obter sua localização. Busque pela cidade ou navegue pelo mapa.';
  }

  el.btnPerto.addEventListener('click', function () {
    if (el.btnPerto.disabled) return;
    el.btnPerto.disabled = true;
    definirStatus('Obtendo sua localização…');
    obterLocalizacao().then(function (usuario) {
      el.btnPerto.disabled = false;
      estado.usuario = usuario;
      estado.rotuloArea = 'sua localização';
      moverMapa(function () {
        mapa.setView([usuario.lat, usuario.lng], 13, { animate: false });
      });
      carregarPerto(usuario);
    }, function (erro) {
      el.btnPerto.disabled = false;
      definirStatus(mensagemGeolocalizacao(erro));
    });
  });

  /* ---------- chips e mapa ---------- */

  function atualizarChips() {
    el.chips.forEach(function (chip) {
      var tipo = chip.getAttribute('data-tipo') || 'todos';
      chip.setAttribute('aria-pressed', tipo === estado.tipo ? 'true' : 'false');
    });
  }

  el.chips.forEach(function (chip) {
    chip.addEventListener('click', function () {
      var tipo = chip.getAttribute('data-tipo') || 'todos';
      if (tipo === estado.tipo) return;
      estado.tipo = tipo;
      atualizarChips();
      recarregarComFiltro();
    });
  });

  function aplicarFiltrosLocais() {
    estado.buscaParoquia = el.buscaParoquia.value;
    estado.faixaHorario = el.filtroHorario.value || 'todos';
    estado.periodo = el.filtroPeriodo.value || 'todos';
    estado.selecionadaId = null;
    estado.expandidaId = null;
    cacheVisiveisFonte = null;
    cacheAgendaChave = '';
    renderizarMapa();
    renderizarLista();
  }

  el.buscaParoquia.addEventListener('input', function () {
    if (timerFiltroLocal) clearTimeout(timerFiltroLocal);
    timerFiltroLocal = setTimeout(aplicarFiltrosLocais, 120);
  });
  el.filtroHorario.addEventListener('change', aplicarFiltrosLocais);
  el.filtroPeriodo.addEventListener('change', aplicarFiltrosLocais);
  el.limparFiltros.addEventListener('click', function () {
    el.buscaParoquia.value = '';
    el.filtroHorario.value = 'todos';
    el.filtroPeriodo.value = 'todos';
    aplicarFiltrosLocais();
  });

  el.btnBrasil.addEventListener('click', function () {
    estado.rotuloArea = 'Brasil';
    esconderSugestoes();
    definirStatus('');
    moverMapa(function () {
      mapa.fitBounds(BRASIL_BOUNDS, { animate: false });
    });
    carregarArea();
  });

  el.mapa.addEventListener('click', function (evento) {
    var botao = evento.target && evento.target.closest ? evento.target.closest('[data-acao="abrir"]') : null;
    if (!botao) return;
    var id = botao.getAttribute('data-id');
    selecionarIgreja(id, { rolarLista: true, expandir: true });
  });

  mapa.on('moveend zoomend', function () {
    if (estado.movimentoProgramatico) return;
    if (Date.now() < estado.ignorarMovimentoAte) return;
    estado.modo = 'area';
    estado.rotuloArea = null;
    agendarCargaArea();
  });

  function recarregarAposSalvar(igreja, editado) {
    el.buscaParoquia.value = '';
    el.filtroHorario.value = 'todos';
    el.filtroPeriodo.value = 'todos';
    estado.buscaParoquia = '';
    estado.faixaHorario = 'todos';
    estado.periodo = 'todos';
    estado.tipo = 'todos';
    atualizarChips();
    cacheVisiveisFonte = null;
    cacheAgendaChave = '';
    estado.selecionadaId = null;
    estado.expandidaId = null;
    estado.modo = 'area';
    estado.rotuloArea = null;
    if (igreja && typeof igreja.lat === 'number' && typeof igreja.lng === 'number' && isFinite(igreja.lat) && isFinite(igreja.lng)) {
      moverMapa(function () {
        mapa.setView([igreja.lat, igreja.lng], 15, { animate: false });
      });
    }
    var promessa = carregarArea();
    if (!promessa || typeof promessa.then !== 'function') return;
    promessa.then(function () {
      if (!igreja || !igrejaPorId(igreja.id)) return;
      var rotulo = igreja.communityKind === 'chapel' ? 'Capela' : 'Paróquia';
      definirStatus(editado
        ? rotulo + ' atualizada. As alterações já aparecem para todos os usuários.'
        : rotulo + ' registrada. Ela já aparece para todos os usuários.');
    });
  }

  function aoRegistrar(igreja) {
    recarregarAposSalvar(igreja, false);
  }

  function aoEditar(igreja) {
    recarregarAposSalvar(igreja, true);
  }

  function aoEnviarPedido() {
    definirStatus('Pedido de atualização enviado ao desenvolvedor.');
  }

  /* ---------- início ---------- */

  if (Registro && el.mapa) {
    instanciaRegistro = Registro.iniciar({
      comunidade: Comunidade,
      dados: Dados,
      mapa: mapa,
      auth: auth,
      aoSalvar: aoRegistrar,
      aoEditar: aoEditar,
      aoAbrir: function () { if (instanciaPedido) instanciaPedido.fechar(); }
    });
  }
  if (Pedido && Comunidade) {
    instanciaPedido = Pedido.iniciar({
      comunidade: Comunidade,
      auth: auth,
      aoEnviar: aoEnviarPedido,
      aoAbrir: function () { if (instanciaRegistro) instanciaRegistro.fechar(); }
    });
  }

  var cargaComunidade = Comunidade
    ? Comunidade.carregar().catch(function () { return []; })
    : Promise.resolve([]);
  Promise.all([cargaComunidade, carregarUsuarioId()]).then(function (resultado) {
    estado.usuarioId = resultado[1] || null;
    atualizarChips();
    carregarArea();
  });
})();
