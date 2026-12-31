(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MeditacaoCore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var STAGE_IDS = ['preparacao', 'consideracao', 'afeicoes', 'resolucoes', 'conclusao'];
  var PESOS_BASE = { preparacao: 1, consideracao: 4, afeicoes: 4, resolucoes: 1, conclusao: 2 };
  var FATOR_FOCO = 3;
  var MIN_GUIADO = 5;
  var MAX_MINUTOS = 180;
  var PADRAO_LIVRE = 15;
  var PADRAO_GUIADO = 60;
  var PADRAO_VOLUME = 0.5;

  var ETAPAS = [
    { id: 'preparacao', nome: 'Preparação', citacao: 'Filoteia, II, 1–4' },
    { id: 'consideracao', nome: 'Consideração', citacao: 'Filoteia, II, 5' },
    { id: 'afeicoes', nome: 'Afeições', citacao: 'Filoteia, II, 6–8' },
    { id: 'resolucoes', nome: 'Resoluções', citacao: 'Filoteia, II, 6' },
    { id: 'conclusao', nome: 'Conclusão', citacao: 'Filoteia, II, 7' }
  ];

  var FOCOS = [
    {
      id: 'equilibrado',
      nome: 'Hora completa',
      descricao: 'Todas as etapas do método, com a divisão sugerida para uma hora.'
    },
    {
      id: 'preparacao',
      nome: 'Foco na Preparação',
      descricao: 'Mais tempo para a presença de Deus, a invocação e a composição de lugar (II, 1–4).'
    },
    {
      id: 'consideracao',
      nome: 'Foco na Consideração',
      descricao: 'Mais tempo para aplicar o entendimento ao mistério proposto (II, 5).'
    },
    {
      id: 'afeicoes',
      nome: 'Foco nas Afeições',
      descricao: 'Mais tempo para os colóquios, o amor, a gratidão e a contrição (II, 6–8).'
    },
    {
      id: 'resolucoes',
      nome: 'Foco nas Resoluções',
      descricao: 'Mais tempo para formular propósitos concretos e particulares para o dia (II, 6).'
    },
    {
      id: 'conclusao',
      nome: 'Foco na Conclusão',
      descricao: 'Mais tempo para a ação de graças, a oferta, a súplica e o ramalhete espiritual (II, 7).'
    }
  ];

  function limitarMinutos(valor, minimo, maximo, padrao) {
    var n = valor;
    if (n === null || n === undefined || n === '' || typeof n === 'boolean') n = NaN;
    else n = Number(n);
    if (!isFinite(n)) n = padrao;
    n = Math.floor(n);
    if (!isFinite(n)) n = padrao;
    return Math.min(maximo, Math.max(minimo, n));
  }

  function focoValido(focoId) {
    return STAGE_IDS.indexOf(focoId) !== -1;
  }

  function normalizarEtapas(valor) {
    if (!Array.isArray(valor) || valor.length !== STAGE_IDS.length) return null;
    var res = [];
    var soma = 0;
    for (var i = 0; i < valor.length; i += 1) {
      var bruto = valor[i];
      if (bruto === null || bruto === undefined || bruto === '' || typeof bruto === 'boolean') return null;
      var n = Number(bruto);
      if (!isFinite(n)) return null;
      n = Math.floor(n);
      if (n < 1 || n > MAX_MINUTOS) return null;
      res.push(n);
      soma += n;
    }
    if (soma > MAX_MINUTOS) return null;
    return res;
  }

  function alocarMinutos(totalMinutos, focoId) {
    var total = limitarMinutos(totalMinutos, MIN_GUIADO, MAX_MINUTOS, PADRAO_GUIADO);
    var foco = focoValido(focoId) ? focoId : null;
    var pesos = STAGE_IDS.map(function (id) {
      return PESOS_BASE[id] * (id === foco ? FATOR_FOCO : 1);
    });
    var somaPesos = pesos.reduce(function (acc, peso) { return acc + peso; }, 0);
    var aloc = pesos.map(function (peso) { return Math.floor(total * peso / somaPesos); });
    var usados = aloc.reduce(function (acc, n) { return acc + n; }, 0);
    var restante = total - usados;
    var ordem = pesos.map(function (peso, indice) {
      var exato = total * peso / somaPesos;
      return { indice: indice, resto: exato - Math.floor(exato) };
    }).sort(function (a, b) {
      if (b.resto !== a.resto) return b.resto - a.resto;
      return a.indice - b.indice;
    });
    for (var i = 0; i < restante; i += 1) {
      aloc[ordem[i % ordem.length].indice] += 1;
    }
    if (total >= STAGE_IDS.length) {
      for (var j = 0; j < aloc.length; j += 1) {
        if (aloc[j] !== 0) continue;
        var maior = 0;
        for (var k = 1; k < aloc.length; k += 1) {
          if (aloc[k] > aloc[maior]) maior = k;
        }
        if (aloc[maior] > 1) {
          aloc[maior] -= 1;
          aloc[j] += 1;
        }
      }
    }
    return aloc;
  }

  function formatarTempo(segundos) {
    var n = Number(segundos);
    if (!isFinite(n) || n < 0) n = 0;
    n = Math.floor(n);
    var minutos = Math.floor(n / 60);
    var resto = n % 60;
    return (minutos < 10 ? '0' : '') + minutos + ':' + (resto < 10 ? '0' : '') + resto;
  }

  function criarPlano(opcoes) {
    opcoes = opcoes || {};
    var modo = opcoes.modo === 'livre' ? 'livre' : 'guiado';
    var etapas = [];
    if (modo === 'livre') {
      var totalLivre = limitarMinutos(opcoes.totalMinutos, 1, MAX_MINUTOS, PADRAO_LIVRE);
      etapas.push({ id: 'livre', minutos: totalLivre, segundos: totalLivre * 60 });
    } else {
      var minutos = normalizarEtapas(opcoes.etapasMinutos);
      if (!minutos) {
        var totalGuiado = limitarMinutos(opcoes.totalMinutos, MIN_GUIADO, MAX_MINUTOS, PADRAO_GUIADO);
        minutos = alocarMinutos(totalGuiado, opcoes.foco);
      }
      for (var i = 0; i < STAGE_IDS.length; i += 1) {
        etapas.push({ id: STAGE_IDS[i], minutos: minutos[i], segundos: minutos[i] * 60 });
      }
    }
    var totalSegundos = 0;
    for (var j = 0; j < etapas.length; j += 1) totalSegundos += etapas[j].segundos;
    return { modo: modo, totalSegundos: totalSegundos, etapas: etapas };
  }

  function localizarNoPlano(plano, decorridoSegundos) {
    var planoOk = plano && Array.isArray(plano.etapas) && plano.etapas.length ? plano : criarPlano({});
    var total = 0;
    for (var i = 0; i < planoOk.etapas.length; i += 1) total += planoOk.etapas[i].segundos;
    var ultimo = planoOk.etapas.length - 1;
    var t = Number(decorridoSegundos);
    if (!isFinite(t) || t < 0) t = 0;
    t = Math.floor(t);
    if (t >= total || total <= 0) {
      return {
        terminado: true,
        indiceEtapa: ultimo,
        decorridoTotalSegundos: total,
        restanteEtapaSegundos: 0,
        restanteTotalSegundos: 0,
        progressoEtapa: 1,
        progressoTotal: 1
      };
    }
    var acumulado = 0;
    for (var j = 0; j < planoOk.etapas.length; j += 1) {
      var duracao = planoOk.etapas[j].segundos;
      var fim = acumulado + duracao;
      if (t < fim) {
        return {
          terminado: false,
          indiceEtapa: j,
          decorridoTotalSegundos: t,
          restanteEtapaSegundos: fim - t,
          restanteTotalSegundos: total - t,
          progressoEtapa: duracao > 0 ? (t - acumulado) / duracao : 0,
          progressoTotal: t / total
        };
      }
      acumulado = fim;
    }
    return {
      terminado: true,
      indiceEtapa: ultimo,
      decorridoTotalSegundos: total,
      restanteEtapaSegundos: 0,
      restanteTotalSegundos: 0,
      progressoEtapa: 1,
      progressoTotal: 1
    };
  }

  function sanitizarPreferencias(bruto) {
    var etapasPadrao = alocarMinutos(PADRAO_GUIADO, 'equilibrado');
    if (!bruto || typeof bruto !== 'object' || Array.isArray(bruto)) {
      return {
        versao: 1,
        modo: 'guiado',
        foco: 'equilibrado',
        etapasMinutos: etapasPadrao,
        totalLivre: PADRAO_LIVRE,
        som: true,
        volume: PADRAO_VOLUME
      };
    }
    var focoOk = FOCOS.some(function (foco) { return foco.id === bruto.foco; });
    var foco = focoOk ? bruto.foco : 'equilibrado';
    var modo = bruto.modo === 'livre' ? 'livre' : 'guiado';
    var etapas = normalizarEtapas(bruto.etapasMinutos);
    if (!etapas) etapas = alocarMinutos(PADRAO_GUIADO, foco);
    var totalLivre = limitarMinutos(bruto.totalLivre, 1, MAX_MINUTOS, PADRAO_LIVRE);
    var som = bruto.som !== false;
    var volume = bruto.volume;
    if (volume === null || volume === undefined || volume === '' || typeof volume === 'boolean') volume = NaN;
    else volume = Number(volume);
    if (!isFinite(volume)) volume = PADRAO_VOLUME;
    else volume = Math.min(1, Math.max(0, volume));
    return {
      versao: 1,
      modo: modo,
      foco: foco,
      etapasMinutos: etapas,
      totalLivre: totalLivre,
      som: som,
      volume: volume
    };
  }

  return {
    STAGE_IDS: STAGE_IDS,
    ETAPAS: ETAPAS,
    FOCOS: FOCOS,
    limitarMinutos: limitarMinutos,
    normalizarEtapas: normalizarEtapas,
    alocarMinutos: alocarMinutos,
    formatarTempo: formatarTempo,
    criarPlano: criarPlano,
    localizarNoPlano: localizarNoPlano,
    sanitizarPreferencias: sanitizarPreferencias
  };
});
