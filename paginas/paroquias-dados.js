(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.ParoquiasDados = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var EMBER_BASE = 'https://ember-mass-times.dpgu.workers.dev';
  var NOMINATIM_BASE = 'https://nominatim.openstreetmap.org';
  var FALLBACK_URL = 'paroquias-fallback.json';
  var CACHE_PREFIX = 'oqc:paroquias:v1:';
  var CACHE_TTL_MS = 24 * 60 * 60 * 1000;
  var CACHE_MAX_CHARS = 200000;
  var TIMEOUT_MS = 10000;
  var LIMITE_AREA = 100;

  function ErroDados(tipo, mensagem) {
    var erro = new Error(mensagem || 'Erro ao carregar dados.');
    erro.name = 'ErroDados';
    erro.tipo = tipo;
    return erro;
  }

  var ambiente = {
    fetch: function (url, init) {
      if (typeof fetch !== 'function') {
        return Promise.reject(ErroDados('rede', 'Serviço de dados indisponível.'));
      }
      return fetch(url, init);
    },
    storage: function () {
      try {
        return typeof localStorage !== 'undefined' ? localStorage : null;
      } catch (e) {
        return null;
      }
    },
    agora: function () {
      return Date.now();
    }
  };

  function configurar(opcoes) {
    opcoes = opcoes || {};
    if (typeof opcoes.fetch === 'function') ambiente.fetch = opcoes.fetch;
    if (Object.prototype.hasOwnProperty.call(opcoes, 'storage')) {
      var storage = opcoes.storage || null;
      ambiente.storage = function () { return storage; };
    }
    if (typeof opcoes.agora === 'function') ambiente.agora = opcoes.agora;
  }

  function montarQuery(params) {
    var partes = [];
    Object.keys(params).forEach(function (chave) {
      var valor = params[chave];
      if (valor === undefined || valor === null || valor === '') return;
      partes.push(encodeURIComponent(chave) + '=' + encodeURIComponent(valor));
    });
    return partes.join('&');
  }

  function lerCache(chave, permitirVencido) {
    var storage = ambiente.storage();
    if (!storage) return null;
    try {
      var bruto = storage.getItem(CACHE_PREFIX + chave);
      if (!bruto) return null;
      var registro = JSON.parse(bruto);
      if (!registro || typeof registro.salvoEm !== 'number') return null;
      if (!permitirVencido && ambiente.agora() - registro.salvoEm > CACHE_TTL_MS) return null;
      return registro.dados;
    } catch (e) {
      return null;
    }
  }

  function gravarCache(chave, dados) {
    var storage = ambiente.storage();
    if (!storage) return;
    try {
      var bruto = JSON.stringify({ salvoEm: ambiente.agora(), dados: dados });
      if (bruto.length > CACHE_MAX_CHARS) return;
      storage.setItem(CACHE_PREFIX + chave, bruto);
    } catch (e) {
      /* cota cheia ou armazenamento indisponível */
    }
  }

  function requisitar(url, opcoes) {
    opcoes = opcoes || {};
    var controlador = typeof AbortController === 'function' ? new AbortController() : null;
    var timer = controlador ? setTimeout(function () { controlador.abort(); }, TIMEOUT_MS) : null;
    var init = { method: 'GET' };
    if (opcoes.headers) init.headers = opcoes.headers;
    if (controlador) init.signal = controlador.signal;

    return ambiente.fetch(url, init).then(function (resp) {
      if (timer) clearTimeout(timer);
      if (resp.status === 429) throw ErroDados('limite', 'Muitas buscas em pouco tempo. Aguarde um instante.');
      if (resp.status === 404) throw ErroDados('nao_encontrado', 'Registro não encontrado.');
      if (!resp.ok) throw ErroDados('rede', 'Falha ao carregar dados (' + resp.status + ').');
      return resp.json();
    }, function (erro) {
      if (timer) clearTimeout(timer);
      if (erro && erro.name === 'AbortError') throw ErroDados('timeout', 'O serviço demorou para responder.');
      throw ErroDados('rede', 'Sem conexão com o serviço de horários.');
    });
  }

  function requisitarComCache(url, chaveCache, opcoes) {
    var atual = lerCache(chaveCache, false);
    if (atual) return Promise.resolve(atual);
    return requisitar(url, opcoes).then(function (dados) {
      gravarCache(chaveCache, dados);
      return dados;
    }, function (erro) {
      var vencido = lerCache(chaveCache, true);
      if (vencido) return vencido;
      throw erro;
    });
  }

  function buscarPorArea(bounds, opcoes) {
    opcoes = opcoes || {};
    var bbox = [bounds.oeste, bounds.sul, bounds.leste, bounds.norte].map(String).join(',');
    var query = montarQuery({
      bbox: bbox,
      kind: opcoes.tipo,
      limit: opcoes.limite || LIMITE_AREA
    });
    var url = EMBER_BASE + '/churches?' + query;
    return requisitarComCache(url, 'area:' + query).then(function (dados) {
      return {
        igrejas: Array.isArray(dados && dados.churches) ? dados.churches : [],
        clusters: Array.isArray(dados && dados.clusters) ? dados.clusters : []
      };
    });
  }

  function buscarPerto(lat, lng, opcoes) {
    opcoes = opcoes || {};
    var query = montarQuery({
      lat: lat,
      lng: lng,
      radiusKm: opcoes.raioKm || 25,
      kind: opcoes.tipo,
      limit: opcoes.limite || 30
    });
    var url = EMBER_BASE + '/churches/near?' + query;
    return requisitarComCache(url, 'perto:' + query).then(function (dados) {
      return Array.isArray(dados && dados.churches) ? dados.churches : [];
    });
  }

  function buscarIgreja(id) {
    var url = EMBER_BASE + '/churches/' + encodeURIComponent(id);
    return requisitarComCache(url, 'igreja:' + id);
  }

  function buscarCidade(texto) {
    var limpo = String(texto || '').trim();
    if (!limpo) return Promise.resolve([]);
    var query = montarQuery({
      format: 'jsonv2',
      countrycodes: 'br',
      limit: 5,
      q: limpo
    });
    var url = NOMINATIM_BASE + '/search?' + query;
    return requisitarComCache(url, 'cidade:' + limpo.toLowerCase(), {
      headers: { Accept: 'application/json' }
    }).then(function (lista) {
      if (!Array.isArray(lista)) return [];
      return lista.map(function (item) {
        var bb = Array.isArray(item.boundingbox) && item.boundingbox.length === 4
          ? item.boundingbox.map(Number)
          : null;
        return {
          nome: item.display_name || limpo,
          lat: parseFloat(item.lat),
          lng: parseFloat(item.lon),
          caixa: bb ? { sul: bb[0], norte: bb[1], oeste: bb[2], leste: bb[3] } : null
        };
      }).filter(function (cidade) {
        return isFinite(cidade.lat) && isFinite(cidade.lng);
      });
    });
  }

  function geocodificarEndereco(texto) {
    var limpo = String(texto || '').trim();
    if (!limpo) return Promise.resolve(null);
    var query = montarQuery({
      format: 'jsonv2',
      countrycodes: 'br',
      limit: 1,
      q: limpo
    });
    var url = NOMINATIM_BASE + '/search?' + query;
    return requisitarComCache(url, 'endereco:' + limpo.toLowerCase(), {
      headers: { Accept: 'application/json' }
    }).then(function (lista) {
      var item = Array.isArray(lista) ? lista[0] : null;
      if (!item) return null;
      var lat = parseFloat(item.lat);
      var lng = parseFloat(item.lon);
      if (!isFinite(lat) || !isFinite(lng)) return null;
      return { lat: lat, lng: lng, nome: item.display_name || limpo };
    });
  }

  function carregarFallback() {
    return requisitar(FALLBACK_URL).then(function (dados) {
      return {
        meta: dados && dados._meta ? dados._meta : {},
        igrejas: Array.isArray(dados && dados.igrejas) ? dados.igrejas : []
      };
    });
  }

  return {
    EMBER_BASE: EMBER_BASE,
    CACHE_PREFIX: CACHE_PREFIX,
    configurar: configurar,
    buscarPorArea: buscarPorArea,
    buscarPerto: buscarPerto,
    buscarIgreja: buscarIgreja,
    buscarCidade: buscarCidade,
    geocodificarEndereco: geocodificarEndereco,
    carregarFallback: carregarFallback
  };
});
