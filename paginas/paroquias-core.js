(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('../assets/vendor/rrule.min.js'));
  } else {
    root.ParoquiasCore = factory(root.rrule);
  }
})(typeof self !== 'undefined' ? self : this, function (rruleLib) {
  'use strict';

  var DIAS_SEMANA = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];
  var ORDEM_TIPOS = { mass: 0, confession: 1, adoration: 2 };
  var ROTULOS_TIPO = { mass: 'Missa', confession: 'Confissão', adoration: 'Adoração' };
  var MS_POR_DIA = 24 * 60 * 60 * 1000;
  var HORIZONTE_PROXIMA_MS = 400 * MS_POR_DIA;

  function pad2(n) {
    return (n < 10 ? '0' : '') + n;
  }

  function formatarDataUtc(d) {
    return d.getUTCFullYear() + '-' + pad2(d.getUTCMonth() + 1) + '-' + pad2(d.getUTCDate());
  }

  function rotuloTipo(kind) {
    return ROTULOS_TIPO[kind] || 'Outros';
  }

  function ordemTipo(kind) {
    return Object.prototype.hasOwnProperty.call(ORDEM_TIPOS, kind) ? ORDEM_TIPOS[kind] : 9;
  }

  function timezoneValido(timeZone) {
    if (!timeZone) return 'America/Sao_Paulo';
    try {
      new Intl.DateTimeFormat('en-CA', { timeZone: timeZone }).format(new Date());
      return timeZone;
    } catch (e) {
      return 'America/Sao_Paulo';
    }
  }

  function partesNoFuso(agora, timeZone, opcoes) {
    var partes = new Intl.DateTimeFormat('en-CA', Object.assign({ timeZone: timeZone }, opcoes)).formatToParts(agora);
    var res = {};
    partes.forEach(function (p) {
      if (p.type !== 'literal') res[p.type] = p.value;
    });
    return res;
  }

  function dataNoFuso(agora, timeZone) {
    var p = partesNoFuso(agora, timeZone, { year: 'numeric', month: '2-digit', day: '2-digit' });
    return { ano: parseInt(p.year, 10), mes: parseInt(p.month, 10), dia: parseInt(p.day, 10) };
  }

  function horaNoFuso(agora, timeZone) {
    var p = partesNoFuso(agora, timeZone, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
    return { hora: parseInt(p.hour, 10) % 24, minuto: parseInt(p.minute, 10) };
  }

  function parseHora(valor) {
    var m = /^(\d{1,2}):(\d{2})$/.exec(String(valor || '').trim());
    if (!m) return null;
    var hora = parseInt(m[1], 10);
    var minuto = parseInt(m[2], 10);
    if (hora > 23 || minuto > 59) return null;
    return { hora: hora, minuto: minuto };
  }

  function datasIcal(valor) {
    if (!valor) return [];
    var datas = [];
    String(valor).split(/\r?\n/).forEach(function (linha) {
      linha = linha.trim();
      if (!linha) return;
      var prefixo = /^[A-Z-]+(?:;[^:]*)?:(.*)$/.exec(linha);
      var corpo = prefixo ? prefixo[1] : linha;
      corpo.split(',').forEach(function (token) {
        token = token.trim();
        if (!token) return;
        var m = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z?$/i.exec(token);
        if (m) {
          datas.push(new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6])));
          return;
        }
        var d = new Date(token);
        if (!isNaN(d.getTime())) datas.push(d);
      });
    });
    return datas;
  }

  function construirRegra(servico, dtstart) {
    if (!rruleLib || !rruleLib.RRule || !servico) return null;
    var texto = String(servico.rrule || '').trim();
    if (!texto) return null;
    var linhas = texto.split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean);
    var corpo = linhas[linhas.length - 1];
    if (linhas.length > 1) {
      var regraLinha = linhas.find(function (l) { return /^RRULE:/i.test(l); });
      if (regraLinha) corpo = regraLinha;
    }
    corpo = corpo.replace(/^RRULE:/i, '');
    try {
      var opcoes = rruleLib.RRule.parseString(corpo);
      if (!opcoes || typeof opcoes.freq === 'undefined') return null;
      opcoes.dtstart = dtstart;
      var conjunto = new rruleLib.RRuleSet();
      conjunto.rrule(new rruleLib.RRule(opcoes));
      datasIcal(servico.exdate).forEach(function (d) { conjunto.exdate(d); });
      datasIcal(servico.rdate).forEach(function (d) { conjunto.rdate(d); });
      return conjunto;
    } catch (e) {
      return null;
    }
  }

  function criarItem(servico, ocorrencia) {
    return {
      tipo: servico.kind || 'outros',
      rotuloTipo: rotuloTipo(servico.kind),
      hora: pad2(ocorrencia.getUTCHours()) + ':' + pad2(ocorrencia.getUTCMinutes()),
      fim: servico.endTime || null,
      nota: servico.note || '',
      local: servico.locationNote || '',
      celebracaoPalavra: servico.heldAsWordCelebration || null
    };
  }

  function encontrarProxima(servicos, timeZone, agora, tipoFiltro) {
    var hoje = dataNoFuso(agora, timeZone);
    var horaAtual = horaNoFuso(agora, timeZone);
    var agoraFlutuante = new Date(Date.UTC(hoje.ano, hoje.mes - 1, hoje.dia, horaAtual.hora, horaAtual.minuto, 0));
    var limite = new Date(agoraFlutuante.getTime() + HORIZONTE_PROXIMA_MS);
    var melhor = null;

    (Array.isArray(servicos) ? servicos : []).forEach(function (servico) {
      if (!servico) return;
      if (tipoFiltro && servico.kind !== tipoFiltro) return;
      var hm = parseHora(servico.startTime);
      if (!hm) return;
      var dtstart = new Date(Date.UTC(hoje.ano, hoje.mes - 1, hoje.dia, hm.hora, hm.minuto, 0));
      var conjunto = construirRegra(servico, dtstart);
      if (!conjunto) return;
      var oc;
      try {
        oc = conjunto.after(agoraFlutuante, true);
      } catch (e) {
        return;
      }
      if (!oc || oc > limite) return;
      if (!melhor || oc < melhor.ocorrencia) {
        melhor = { ocorrencia: oc, item: criarItem(servico, oc) };
      }
    });

    if (!melhor) return null;

    var oc = melhor.ocorrencia;
    var inicioOc = Date.UTC(oc.getUTCFullYear(), oc.getUTCMonth(), oc.getUTCDate());
    var inicioHoje = Date.UTC(hoje.ano, hoje.mes - 1, hoje.dia);
    var diffDias = Math.round((inicioOc - inicioHoje) / MS_POR_DIA);
    var rotuloDia;
    if (diffDias === 0) rotuloDia = 'Hoje';
    else if (diffDias === 1) rotuloDia = 'Amanhã';
    else rotuloDia = DIAS_SEMANA[oc.getUTCDay()];

    return Object.assign({ data: formatarDataUtc(oc), rotuloDia: rotuloDia }, melhor.item);
  }

  function expandirHorarios(igreja, agora, dias) {
    agora = agora instanceof Date && !isNaN(agora.getTime()) ? agora : new Date();
    dias = Math.max(1, parseInt(dias, 10) || 7);
    var tz = timezoneValido(igreja && igreja.timezone);
    var hoje = dataNoFuso(agora, tz);
    var inicioJanela = new Date(Date.UTC(hoje.ano, hoje.mes - 1, hoje.dia, 0, 0, 0));
    var fimJanela = new Date(Date.UTC(hoje.ano, hoje.mes - 1, hoje.dia + dias, 0, 0, 0));

    var ordemDatas = [];
    var mapa = {};
    for (var i = 0; i < dias; i++) {
      var chave = formatarDataUtc(new Date(Date.UTC(hoje.ano, hoje.mes - 1, hoje.dia + i)));
      ordemDatas.push(chave);
      mapa[chave] = [];
    }

    var servicos = igreja && Array.isArray(igreja.services) ? igreja.services : [];
    servicos.forEach(function (servico) {
      if (!servico) return;
      var hm = parseHora(servico.startTime);
      if (!hm) return;
      var dtstart = new Date(Date.UTC(hoje.ano, hoje.mes - 1, hoje.dia, hm.hora, hm.minuto, 0));
      var conjunto = construirRegra(servico, dtstart);
      if (!conjunto) return;
      var ocorrencias;
      try {
        ocorrencias = conjunto.between(inicioJanela, fimJanela, true);
      } catch (e) {
        return;
      }
      ocorrencias.forEach(function (oc) {
        var chaveOc = formatarDataUtc(oc);
        if (!Object.prototype.hasOwnProperty.call(mapa, chaveOc)) return;
        mapa[chaveOc].push(Object.assign(criarItem(servico, oc), { _ordem: ordemTipo(servico.kind) }));
      });
    });

    var diasRes = ordemDatas.map(function (chave, indice) {
      var itens = mapa[chave].sort(function (a, b) {
        return a.hora.localeCompare(b.hora) || a._ordem - b._ordem;
      }).map(function (item) {
        delete item._ordem;
        return item;
      });
      var rotulo;
      if (indice === 0) rotulo = 'Hoje';
      else if (indice === 1) rotulo = 'Amanhã';
      else rotulo = DIAS_SEMANA[new Date(chave + 'T00:00:00Z').getUTCDay()];
      return { data: chave, rotulo: rotulo, itens: itens };
    });

    return {
      dias: diasRes,
      proxima: encontrarProxima(servicos, tz, agora, null)
    };
  }

  function proximaCelebracao(igreja, agora, tipo) {
    agora = agora instanceof Date && !isNaN(agora.getTime()) ? agora : new Date();
    var tz = timezoneValido(igreja && igreja.timezone);
    var servicos = igreja && Array.isArray(igreja.services) ? igreja.services : [];
    return encontrarProxima(servicos, tz, agora, tipo || null);
  }

  function criarId(igreja) {
    var base = [igreja && igreja.name, igreja && igreja.city].filter(Boolean).join(' ') || 'igreja';
    var slug = base.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    return slug || 'igreja';
  }

  function mesclarIgrejas(listaApi, listaFallback) {
    var vistas = {};
    var resultado = [];
    function adicionar(igreja) {
      if (!igreja || typeof igreja !== 'object') return;
      var id = igreja.id ? String(igreja.id) : criarId(igreja);
      if (vistas[id]) return;
      vistas[id] = true;
      resultado.push(igreja.id ? igreja : Object.assign({}, igreja, { id: id }));
    }
    (Array.isArray(listaApi) ? listaApi : []).forEach(adicionar);
    (Array.isArray(listaFallback) ? listaFallback : []).forEach(adicionar);
    return resultado;
  }

  function distanciaKm(lat1, lng1, lat2, lng2) {
    var R = 6371.0088;
    var rad = Math.PI / 180;
    var dLat = (lat2 - lat1) * rad;
    var dLng = (lng2 - lng1) * rad;
    var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
  }

  function formatarDistancia(km) {
    if (typeof km !== 'number' || !isFinite(km)) return '';
    if (km < 1) return Math.round(km * 1000) + ' m';
    try {
      return new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(km) + ' km';
    } catch (e) {
      return km.toFixed(1).replace('.', ',') + ' km';
    }
  }

  return {
    expandirHorarios: expandirHorarios,
    proximaCelebracao: proximaCelebracao,
    distanciaKm: distanciaKm,
    formatarDistancia: formatarDistancia,
    mesclarIgrejas: mesclarIgrejas,
    criarId: criarId,
    rotuloTipo: rotuloTipo
  };
});
