(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./paroquias-core.js'), null);
  } else {
    root.ParoquiasComunidade = factory(root.ParoquiasCore, root.catolicWebSupabase || null);
  }
})(typeof self !== 'undefined' ? self : this, function (Core, clienteInicial) {
  'use strict';

  var TABELA = 'community_churches';
  var TABELA_PEDIDOS = 'community_church_update_requests';
  var TIPOS_LOCAIS = ['parish', 'chapel'];
  var TIPOS_SERVICO = ['mass', 'confession', 'adoration'];
  var ORDEM_DIAS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
  var DIAS_BRUTO_RE = /^(SU|MO|TU|WE|TH|FR|SA)(,(SU|MO|TU|WE|TH|FR|SA))*$/;
  var DIAS_BYDAY = {
    todos: 'MO,TU,WE,TH,FR,SA,SU',
    'seg-sex': 'MO,TU,WE,TH,FR',
    'seg-sab': 'MO,TU,WE,TH,FR,SA',
    SU: 'SU',
    MO: 'MO',
    TU: 'TU',
    WE: 'WE',
    TH: 'TH',
    FR: 'FR',
    SA: 'SA'
  };
  var UF_VALIDAS = [
    'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS',
    'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC',
    'SP', 'SE', 'TO'
  ];
  var HORA_RE = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;
  var RRULE_RE = /^FREQ=WEEKLY;BYDAY=(SU|MO|TU|WE|TH|FR|SA)(,(SU|MO|TU|WE|TH|FR|SA)){0,6}$/;
  var URL_RE = /^https?:\/\/\S+$/i;
  var BOUNDS_BR = { latMin: -35, latMax: 6, lngMin: -74, lngMax: -34 };

  var cliente = clienteInicial || null;
  var cache = [];

  function configurar(opcoes) {
    cliente = (opcoes && opcoes.client) || null;
    cache = [];
  }

  function texto(valor) {
    return typeof valor === 'string' ? valor.trim() : '';
  }

  function normalizarByday(byday) {
    var partes = typeof byday === 'string' ? byday.split(',') : [];
    var vistos = {};
    partes.forEach(function (parte) {
      if (ORDEM_DIAS.indexOf(parte) !== -1) vistos[parte] = true;
    });
    return ORDEM_DIAS.filter(function (dia) {
      return vistos[dia];
    }).join(',');
  }

  function diaValido(dias) {
    if (typeof dias !== 'string') return false;
    return Object.prototype.hasOwnProperty.call(DIAS_BYDAY, dias) || DIAS_BRUTO_RE.test(dias);
  }

  function notaValida(valor) {
    return valor === undefined || valor === null ||
      (typeof valor === 'string' && valor.length <= 200);
  }

  function podeEditar(igreja, usuarioId) {
    return !!(igreja && igreja.community && usuarioId && igreja.createdBy &&
      String(igreja.createdBy) === String(usuarioId));
  }

  function sanitizarServicos(services) {
    if (!Array.isArray(services)) return [];
    var resultado = [];
    for (var i = 0; i < services.length && resultado.length < 30; i++) {
      var item = services[i];
      if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
      if (TIPOS_SERVICO.indexOf(item.kind) === -1) continue;
      if (typeof item.startTime !== 'string' || !HORA_RE.test(item.startTime)) continue;
      if (typeof item.rrule !== 'string' || !RRULE_RE.test(item.rrule)) continue;
      var limpo = { kind: item.kind, startTime: item.startTime, rrule: item.rrule };
      var valido = true;
      if (item.note !== undefined && item.note !== null) {
        if (typeof item.note !== 'string' || item.note.length > 200) valido = false;
        else limpo.note = item.note;
      }
      if (item.locationNote !== undefined && item.locationNote !== null) {
        if (typeof item.locationNote !== 'string' || item.locationNote.length > 200) valido = false;
        else limpo.locationNote = item.locationNote;
      }
      if (valido) resultado.push(limpo);
    }
    return resultado;
  }

  function mapearRegistro(row) {
    if (!row || typeof row !== 'object') return null;
    if (!row.id || !row.name || !row.city) return null;
    var lat = Number(row.lat);
    var lng = Number(row.lng);
    if (!isFinite(lat) || !isFinite(lng)) return null;
    var services = sanitizarServicos(row.services);
    var notas = typeof row.notes === 'string' && row.notes.trim() ? row.notes : '';
    return {
      id: 'comunidade-' + String(row.id),
      name: row.name,
      address: row.address || '',
      city: row.city,
      region: row.region || '',
      lat: lat,
      lng: lng,
      timezone: 'America/Sao_Paulo',
      phoneE164: row.phone || null,
      url: row.url || null,
      services: services,
      hasStructuredSchedule: services.length > 0,
      texts: notas ? [{ kind: 'outros', rawText: notas }] : [],
      lastVerifiedAt: row.created_at || null,
      verifiedSource: 'community',
      community: true,
      communityKind: row.kind === 'chapel' ? 'chapel' : 'parish',
      createdAt: row.created_at || null,
      createdBy: row.created_by || null
    };
  }

  function servicosParaHorarios(services) {
    var resultado = [];
    var grupos = ['todos', 'seg-sex', 'seg-sab'];
    sanitizarServicos(services).forEach(function (servico) {
      var encontro = /BYDAY=([^;]+)/.exec(servico.rrule);
      if (!encontro) return;
      var normalizado = normalizarByday(encontro[1]);
      if (!normalizado) return;
      var dias = null;
      for (var i = 0; i < grupos.length; i++) {
        if (normalizado === normalizarByday(DIAS_BYDAY[grupos[i]])) {
          dias = grupos[i];
          break;
        }
      }
      if (!dias) dias = normalizado;
      var linha = { kind: servico.kind, dias: dias, hora: servico.startTime };
      if (servico.note !== undefined) linha.note = servico.note;
      if (servico.locationNote !== undefined) linha.locationNote = servico.locationNote;
      resultado.push(linha);
    });
    return resultado;
  }

  function validarFormulario(dados) {
    dados = dados || {};
    var erros = [];
    if (TIPOS_LOCAIS.indexOf(dados.kind) === -1) erros.push('Escolha paróquia ou capela.');
    var nome = texto(dados.name);
    if (nome.length < 2 || nome.length > 160) erros.push('Informe o nome (2 a 160 caracteres).');
    if (texto(dados.address).length > 200) erros.push('O endereço deve ter até 200 caracteres.');
    var cidade = texto(dados.city);
    if (cidade.length < 2 || cidade.length > 100) erros.push('Informe a cidade (2 a 100 caracteres).');
    if (UF_VALIDAS.indexOf(dados.region) === -1) erros.push('Escolha uma UF válida.');
    var lat = dados.lat;
    var lng = dados.lng;
    var coordsOk = typeof lat === 'number' && typeof lng === 'number' && isFinite(lat) && isFinite(lng) &&
      lat >= BOUNDS_BR.latMin && lat <= BOUNDS_BR.latMax &&
      lng >= BOUNDS_BR.lngMin && lng <= BOUNDS_BR.lngMax;
    if (!coordsOk) erros.push('Escolha a localização no mapa ou localize pelo endereço.');
    if (texto(dados.phone).length > 30) erros.push('O telefone deve ter até 30 caracteres.');
    var site = texto(dados.url);
    if (site && !URL_RE.test(site)) erros.push('Informe um site começando com http:// ou https://.');
    if (texto(dados.notes).length > 1000) erros.push('As observações devem ter até 1000 caracteres.');
    var horarios = dados.horarios == null ? [] : dados.horarios;
    if (!Array.isArray(horarios) || horarios.length > 30) {
      erros.push('Adicione no máximo 30 horários.');
    } else {
      for (var i = 0; i < horarios.length; i++) {
        var linha = horarios[i] || {};
        if (TIPOS_SERVICO.indexOf(linha.kind) === -1 || !diaValido(linha.dias) ||
          typeof linha.hora !== 'string' || !HORA_RE.test(linha.hora) ||
          !notaValida(linha.note) || !notaValida(linha.locationNote)) {
          erros.push('Horário ' + (i + 1) + ' inválido.');
        }
      }
    }
    return erros;
  }

  function montarServicos(horarios) {
    if (!Array.isArray(horarios)) return [];
    var servicos = [];
    horarios.forEach(function (linha) {
      if (!linha) return;
      if (TIPOS_SERVICO.indexOf(linha.kind) === -1) return;
      if (!diaValido(linha.dias)) return;
      if (typeof linha.hora !== 'string' || !HORA_RE.test(linha.hora)) return;
      if (!notaValida(linha.note) || !notaValida(linha.locationNote)) return;
      var byday = DIAS_BYDAY[linha.dias] || normalizarByday(linha.dias);
      if (!byday) return;
      var servico = {
        kind: linha.kind,
        startTime: linha.hora,
        rrule: 'FREQ=WEEKLY;BYDAY=' + byday
      };
      if (typeof linha.note === 'string' && linha.note.length) servico.note = linha.note;
      if (typeof linha.locationNote === 'string' && linha.locationNote.length) {
        servico.locationNote = linha.locationNote;
      }
      servicos.push(servico);
    });
    return servicos;
  }

  function validarPedido(igreja, mensagem) {
    igreja = igreja || {};
    var erros = [];
    var id = String(igreja.id || '').trim();
    var nome = texto(igreja.name);
    if (!id || !nome || id.length > 500) {
      erros.push('Paróquia inválida para o pedido.');
    }
    var textoMensagem = texto(mensagem);
    if (textoMensagem.length < 10 || textoMensagem.length > 1000) {
      erros.push('Descreva o que precisa ser atualizado (10 a 1000 caracteres).');
    }
    return erros;
  }

  function mensagemErroSupabase(erro, acao) {
    erro = erro || {};
    var mensagem = typeof erro.message === 'string' ? erro.message : '';
    if (erro.status === 401 || erro.code === 'PGRST301' || /jwt|session/i.test(mensagem)) {
      return 'Sua sessão expirou. Entre novamente para ' + (acao === 'editar' ? 'editar.' : 'registrar.');
    }
    if (erro.code === '23514') return 'Confira os dados informados e tente novamente.';
    if (erro.name === 'TypeError' || /fetch|network/i.test(mensagem)) {
      return 'Não foi possível salvar agora. Verifique sua conexão e tente novamente.';
    }
    return 'Não foi possível salvar agora. Tente novamente.';
  }

  function mensagemErroPedidoSupabase(erro) {
    erro = erro || {};
    var mensagem = typeof erro.message === 'string' ? erro.message : '';
    if (erro.status === 401 || erro.code === 'PGRST301' || /jwt|session/i.test(mensagem)) {
      return 'Sua sessão expirou. Entre novamente para enviar o pedido.';
    }
    if (erro.code === '23514') return 'Confira a mensagem e tente novamente.';
    if (erro.code === '42P01' || erro.code === 'PGRST205') {
      return 'Envio de pedido indisponível neste momento. Tente novamente mais tarde.';
    }
    if (erro.name === 'TypeError' || /fetch|network/i.test(mensagem)) {
      return 'Não foi possível enviar agora. Verifique sua conexão e tente novamente.';
    }
    return 'Não foi possível enviar agora. Tente novamente.';
  }

  function comporIgrejas(igrejasEmber, comunidades, filtro) {
    var base = Array.isArray(igrejasEmber) ? igrejasEmber.slice() : [];
    if (!filtro || !Array.isArray(comunidades) || !comunidades.length) return base;
    var vistos = {};
    base.forEach(function (igreja) {
      if (igreja && igreja.id !== undefined && igreja.id !== null) vistos[String(igreja.id)] = true;
    });
    comunidades.forEach(function (igreja) {
      if (!igreja || igreja.id === undefined || igreja.id === null) return;
      var id = String(igreja.id);
      if (vistos[id]) return;
      var lat = Number(igreja.lat);
      var lng = Number(igreja.lng);
      if (!isFinite(lat) || !isFinite(lng)) return;
      if (filtro.limites) {
        var limites = filtro.limites;
        if (lng < limites.oeste || lng > limites.leste || lat < limites.sul || lat > limites.norte) return;
        vistos[id] = true;
        base.push(igreja);
        return;
      }
      if (filtro.usuario) {
        if (!Core || typeof Core.distanciaKm !== 'function') return;
        var distancia = Core.distanciaKm(filtro.usuario.lat, filtro.usuario.lng, lat, lng);
        if (!isFinite(distancia) || distancia > filtro.raioKm) return;
        vistos[id] = true;
        base.push(Object.assign({}, igreja, { distanceKm: distancia }));
      }
    });
    return base;
  }

  function carregar() {
    if (!cliente) return Promise.resolve([]);
    return cliente.from(TABELA).select('*').order('created_at', { ascending: false }).limit(1000)
      .then(function (resposta) {
        if (!resposta || resposta.error) {
          console.warn('Não foi possível carregar as paróquias da comunidade.', resposta && resposta.error);
          return cache.slice();
        }
        cache = (Array.isArray(resposta.data) ? resposta.data : []).map(mapearRegistro).filter(Boolean);
        return cache.slice();
      }, function (erro) {
        console.warn('Não foi possível carregar as paróquias da comunidade.', erro);
        return cache.slice();
      });
  }

  function listar() {
    return cache.slice();
  }

  function montarPayload(dados) {
    return {
      kind: dados.kind,
      name: texto(dados.name),
      address: texto(dados.address) || null,
      city: texto(dados.city),
      region: dados.region,
      lat: dados.lat,
      lng: dados.lng,
      phone: texto(dados.phone) || null,
      url: texto(dados.url) || null,
      notes: texto(dados.notes) || null,
      services: montarServicos(dados.horarios)
    };
  }

  function erroComMensagens(erros) {
    var erroValidacao = new Error(erros.join(' '));
    erroValidacao.mensagens = erros;
    return erroValidacao;
  }

  function salvar(dados) {
    if (!cliente) return Promise.reject(new Error('Cadastro indisponível neste momento.'));
    var erros = validarFormulario(dados);
    if (erros.length) return Promise.reject(erroComMensagens(erros));
    var payload = montarPayload(dados);
    return cliente.from(TABELA).insert(payload).select().single().then(function (resposta) {
      if (!resposta || resposta.error) {
        throw new Error(mensagemErroSupabase(resposta && resposta.error));
      }
      var igreja = mapearRegistro(resposta.data);
      if (!igreja) throw new Error('Não foi possível salvar agora. Tente novamente.');
      cache.unshift(igreja);
      return igreja;
    }, function (erro) {
      throw new Error(mensagemErroSupabase(erro));
    });
  }

  function mensagemErroAtualizacao(erro) {
    erro = erro || {};
    if (erro.status === 403 || erro.code === '42501' || erro.code === 'PGRST116') {
      return 'Você não tem permissão para editar este registro.';
    }
    if (erro.code === '42P01' || erro.code === 'PGRST205') {
      return 'Edição indisponível neste momento. Tente novamente mais tarde.';
    }
    return mensagemErroSupabase(erro, 'editar');
  }

  function atualizar(id, dados) {
    if (!cliente) return Promise.reject(new Error('Cadastro indisponível neste momento.'));
    var erros = validarFormulario(dados);
    if (erros.length) return Promise.reject(erroComMensagens(erros));
    var idBanco = String(id || '').replace(/^comunidade-/, '').trim();
    if (!idBanco) return Promise.reject(new Error('Registro inválido.'));
    var payload = montarPayload(dados);
    return cliente.from(TABELA).update(payload).eq('id', idBanco).select().single().then(function (resposta) {
      if (!resposta || resposta.error) {
        throw new Error(mensagemErroAtualizacao(resposta && resposta.error));
      }
      var igreja = mapearRegistro(resposta.data);
      if (!igreja) throw new Error('Não foi possível salvar agora. Tente novamente.');
      var indice = -1;
      for (var i = 0; i < cache.length; i++) {
        if (cache[i].id === igreja.id) {
          indice = i;
          break;
        }
      }
      if (indice === -1) cache.unshift(igreja);
      else cache[indice] = igreja;
      return igreja;
    }, function (erro) {
      throw new Error(mensagemErroAtualizacao(erro));
    });
  }

  function limitarSnapshot(valor, max) {
    return Array.from(texto(valor)).slice(0, max).join('');
  }

  function enviarPedidoAtualizacao(igreja, mensagem) {
    if (!cliente) {
      return Promise.reject(new Error('Envio de pedido indisponível neste momento. Tente novamente mais tarde.'));
    }
    var erros = validarPedido(igreja, mensagem);
    if (erros.length) return Promise.reject(erroComMensagens(erros));
    var payload = {
      church_id: limitarSnapshot(String(igreja.id).trim(), 500),
      church_name: limitarSnapshot(igreja.name, 300),
      church_address: limitarSnapshot(igreja.address, 500) || null,
      church_city: limitarSnapshot(igreja.city, 200) || null,
      church_region: limitarSnapshot(igreja.region, 100) || null,
      message: texto(mensagem)
    };
    return Promise.resolve(cliente.from(TABELA_PEDIDOS).insert(payload)).then(function (resposta) {
      if (!resposta || resposta.error) {
        throw new Error(mensagemErroPedidoSupabase(resposta && resposta.error));
      }
      return true;
    }, function (erro) {
      throw new Error(mensagemErroPedidoSupabase(erro));
    });
  }

  return {
    UF_VALIDAS: UF_VALIDAS,
    configurar: configurar,
    sanitizarServicos: sanitizarServicos,
    mapearRegistro: mapearRegistro,
    podeEditar: podeEditar,
    servicosParaHorarios: servicosParaHorarios,
    validarFormulario: validarFormulario,
    montarServicos: montarServicos,
    validarPedido: validarPedido,
    mensagemErroSupabase: mensagemErroSupabase,
    mensagemErroPedidoSupabase: mensagemErroPedidoSupabase,
    comporIgrejas: comporIgrejas,
    carregar: carregar,
    listar: listar,
    salvar: salvar,
    atualizar: atualizar,
    enviarPedidoAtualizacao: enviarPedidoAtualizacao
  };
});
