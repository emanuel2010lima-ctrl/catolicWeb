'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Core = require('../paginas/meditacao-core.js');

const HORA = [5, 20, 20, 5, 10];

test('expõe as cinco etapas e os seis modos guiados', () => {
  assert.deepEqual(Core.ETAPAS.map(e => e.id), ['preparacao', 'consideracao', 'afeicoes', 'resolucoes', 'conclusao']);
  assert.deepEqual(Core.FOCOS.map(f => f.id), ['equilibrado', 'preparacao', 'consideracao', 'afeicoes', 'resolucoes', 'conclusao']);
});

test('aloca a hora completa em 5, 20, 20, 5 e 10 minutos', () => {
  assert.deepEqual(Core.alocarMinutos(60, 'equilibrado'), HORA);
  assert.deepEqual(Core.alocarMinutos(60, null), HORA);
});

test('modos de foco redistribuem a hora mantendo o total', () => {
  const esperado = {
    preparacao: [13, 17, 17, 4, 9],
    consideracao: [3, 36, 12, 3, 6],
    afeicoes: [3, 12, 36, 3, 6],
    resolucoes: [4, 17, 17, 13, 9],
    conclusao: [4, 15, 15, 4, 22]
  };
  Object.entries(esperado).forEach(([foco, minutos]) => {
    assert.deepEqual(Core.alocarMinutos(60, foco), minutos, foco);
    assert.equal(minutos.reduce((a, b) => a + b, 0), 60, foco);
  });
});

test('alocação preserva o total em qualquer duração e foco', () => {
  const totais = [5, 15, 30, 45, 60, 120, 180];
  const focos = ['equilibrado', 'preparacao', 'consideracao', 'afeicoes', 'resolucoes', 'conclusao', 'inexistente'];
  totais.forEach(total => {
    focos.forEach(foco => {
      const res = Core.alocarMinutos(total, foco);
      assert.equal(res.length, 5);
      assert.equal(res.reduce((a, b) => a + b, 0), total, `${total}/${foco}`);
      res.forEach(min => assert.ok(Number.isInteger(min) && min >= 0, `${total}/${foco}`));
    });
  });
});

test('alocação garante ao menos um minuto por etapa a partir de 5 minutos', () => {
  ['equilibrado', 'preparacao', 'consideracao', 'afeicoes', 'resolucoes', 'conclusao'].forEach(foco => {
    const res = Core.alocarMinutos(5, foco);
    assert.equal(res.reduce((a, b) => a + b, 0), 5, foco);
    res.forEach(min => assert.ok(min >= 1, foco));
  });
});

test('total inválido é limitado entre 5 e 180 minutos', () => {
  assert.deepEqual(Core.alocarMinutos(999, 'equilibrado'), Core.alocarMinutos(180, 'equilibrado'));
  assert.deepEqual(Core.alocarMinutos(0, 'equilibrado'), Core.alocarMinutos(5, 'equilibrado'));
  assert.deepEqual(Core.alocarMinutos('texto', 'equilibrado'), HORA);
  assert.deepEqual(Core.alocarMinutos(60, 'inexistente'), HORA);
});

test('formatarTempo devolve MM:SS', () => {
  assert.equal(Core.formatarTempo(0), '00:00');
  assert.equal(Core.formatarTempo(59), '00:59');
  assert.equal(Core.formatarTempo(60), '01:00');
  assert.equal(Core.formatarTempo(3599), '59:59');
  assert.equal(Core.formatarTempo(3600), '60:00');
  assert.equal(Core.formatarTempo(10800), '180:00');
});

test('formatarTempo trata valores inválidos', () => {
  assert.equal(Core.formatarTempo(-5), '00:00');
  assert.equal(Core.formatarTempo(NaN), '00:00');
  assert.equal(Core.formatarTempo('abc'), '00:00');
});

test('criarPlano guiado usa etapas personalizadas e total em segundos', () => {
  const plano = Core.criarPlano({ modo: 'guiado', foco: 'equilibrado', etapasMinutos: [1, 2, 3, 4, 5] });
  assert.equal(plano.modo, 'guiado');
  assert.equal(plano.totalSegundos, 15 * 60);
  assert.deepEqual(plano.etapas.map(e => e.id), ['preparacao', 'consideracao', 'afeicoes', 'resolucoes', 'conclusao']);
  assert.deepEqual(plano.etapas.map(e => e.minutos), [1, 2, 3, 4, 5]);
  assert.deepEqual(plano.etapas.map(e => e.segundos), [60, 120, 180, 240, 300]);
});

test('criarPlano guiado sem etapas usa a alocação do foco', () => {
  const plano = Core.criarPlano({ modo: 'guiado', foco: 'afeicoes', totalMinutos: 60 });
  assert.deepEqual(plano.etapas.map(e => e.minutos), [3, 12, 36, 3, 6]);
  assert.equal(plano.totalSegundos, 3600);
});

test('criarPlano rejeita etapas fora do limite de 180 minutos', () => {
  const plano = Core.criarPlano({ modo: 'guiado', foco: 'equilibrado', etapasMinutos: [50, 50, 50, 50, 50] });
  assert.deepEqual(plano.etapas.map(e => e.minutos), HORA);
  assert.equal(plano.totalSegundos, 3600);
});

test('criarPlano livre cria uma etapa única', () => {
  const plano = Core.criarPlano({ modo: 'livre', totalMinutos: 15 });
  assert.equal(plano.modo, 'livre');
  assert.equal(plano.totalSegundos, 900);
  assert.deepEqual(plano.etapas, [{ id: 'livre', minutos: 15, segundos: 900 }]);
});

test('criarPlano livre limita duração entre 1 e 180 minutos', () => {
  assert.equal(Core.criarPlano({ modo: 'livre', totalMinutos: 0 }).totalSegundos, 60);
  assert.equal(Core.criarPlano({ modo: 'livre', totalMinutos: 999 }).totalSegundos, 180 * 60);
  assert.equal(Core.criarPlano({ modo: 'livre', totalMinutos: 'x' }).totalSegundos, 15 * 60);
});

test('localizarNoPlano identifica etapa e tempos restantes', () => {
  const plano = Core.criarPlano({ modo: 'guiado', foco: 'equilibrado', etapasMinutos: HORA });
  assert.deepEqual(Core.localizarNoPlano(plano, 0), {
    terminado: false, indiceEtapa: 0, decorridoTotalSegundos: 0,
    restanteEtapaSegundos: 300, restanteTotalSegundos: 3600,
    progressoEtapa: 0, progressoTotal: 0
  });
  assert.deepEqual(Core.localizarNoPlano(plano, 300), {
    terminado: false, indiceEtapa: 1, decorridoTotalSegundos: 300,
    restanteEtapaSegundos: 1200, restanteTotalSegundos: 3300,
    progressoEtapa: 0, progressoTotal: 300 / 3600
  });
  const fim = Core.localizarNoPlano(plano, 3599);
  assert.equal(fim.indiceEtapa, 4);
  assert.equal(fim.restanteEtapaSegundos, 1);
  assert.equal(fim.restanteTotalSegundos, 1);
  assert.equal(fim.terminado, false);
});

test('localizarNoPlano arredonda o tempo decorrido para segundos inteiros', () => {
  const plano = Core.criarPlano({ modo: 'guiado', foco: 'equilibrado', etapasMinutos: HORA });
  const res = Core.localizarNoPlano(plano, 12.9);
  assert.equal(res.decorridoTotalSegundos, 12);
  assert.equal(res.restanteTotalSegundos, 3588);
  assert.equal(res.restanteEtapaSegundos, 288);
});

test('localizarNoPlano marca término no fim ou depois', () => {
  const plano = Core.criarPlano({ modo: 'guiado', foco: 'equilibrado', etapasMinutos: HORA });
  [3600, 5000].forEach(tempo => {
    const res = Core.localizarNoPlano(plano, tempo);
    assert.equal(res.terminado, true);
    assert.equal(res.indiceEtapa, 4);
    assert.equal(res.restanteEtapaSegundos, 0);
    assert.equal(res.restanteTotalSegundos, 0);
    assert.equal(res.progressoTotal, 1);
  });
});

test('localizarNoPlano trata tempo negativo como zero', () => {
  const plano = Core.criarPlano({ modo: 'livre', totalMinutos: 5 });
  const res = Core.localizarNoPlano(plano, -10);
  assert.equal(res.decorridoTotalSegundos, 0);
  assert.equal(res.restanteTotalSegundos, 300);
  assert.equal(res.indiceEtapa, 0);
  assert.equal(res.restanteEtapaSegundos, 300);
});

test('sanitizarPreferencias devolve padrões para entrada inválida', () => {
  assert.deepEqual(Core.sanitizarPreferencias(null), {
    versao: 1, modo: 'guiado', foco: 'equilibrado', etapasMinutos: HORA,
    totalLivre: 15, som: true, volume: 0.5
  });
  assert.deepEqual(Core.sanitizarPreferencias('lixo'), Core.sanitizarPreferencias(undefined));
});

test('sanitizarPreferencias preserva valores válidos', () => {
  const entrada = {
    versao: 1, modo: 'livre', foco: 'afeicoes', etapasMinutos: [3, 12, 36, 3, 6],
    totalLivre: 45, som: false, volume: 0.2
  };
  assert.deepEqual(Core.sanitizarPreferencias(entrada), entrada);
});

test('sanitizarPreferencias corrige campos fora do domínio', () => {
  const res = Core.sanitizarPreferencias({
    versao: 99, modo: 'outro', foco: 'inexistente', etapasMinutos: [40, 40, 40, 40, 40],
    totalLivre: 999, som: 'sim', volume: 2
  });
  assert.equal(res.versao, 1);
  assert.equal(res.modo, 'guiado');
  assert.equal(res.foco, 'equilibrado');
  assert.deepEqual(res.etapasMinutos, HORA);
  assert.equal(res.totalLivre, 180);
  assert.equal(res.som, true);
  assert.equal(res.volume, 1);
});

test('sanitizarPreferencias usa a divisão do foco quando as etapas são inválidas', () => {
  const res = Core.sanitizarPreferencias({
    modo: 'guiado', foco: 'afeicoes', etapasMinutos: [1, 2, 3], totalLivre: 0, som: false, volume: -1
  });
  assert.deepEqual(res.etapasMinutos, [3, 12, 36, 3, 6]);
  assert.equal(res.totalLivre, 1);
  assert.equal(res.som, false);
  assert.equal(res.volume, 0);
});

test('sanitizarPreferencias rejeita etapas com valores não positivos', () => {
  const res = Core.sanitizarPreferencias({
    foco: 'consideracao', etapasMinutos: [0, 20, 20, 5, 10]
  });
  assert.deepEqual(res.etapasMinutos, Core.alocarMinutos(60, 'consideracao'));
});
