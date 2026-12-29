'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Core = require('../paginas/paroquias-core.js');

test('expande horários semanais e dominicais em 7 dias', () => {
  const igreja = {
    timezone: 'America/Sao_Paulo',
    services: [
      { kind: 'mass', rrule: 'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR', startTime: '12:30' },
      { kind: 'mass', rrule: 'FREQ=WEEKLY;BYDAY=SU', startTime: '18:00' },
      { kind: 'confession', rrule: 'FREQ=WEEKLY;BYDAY=SA,SU', startTime: '09:00' }
    ]
  };
  const res = Core.expandirHorarios(igreja, new Date('2026-12-29T10:00:00Z'), 7);

  assert.equal(res.dias.length, 7);
  assert.equal(res.dias[0].data, '2026-12-29');
  assert.equal(res.dias[0].rotulo, 'Hoje');
  assert.deepEqual(res.dias[0].itens.map(i => `${i.tipo} ${i.hora}`), ['mass 12:30']);
  assert.equal(res.dias[1].rotulo, 'Amanhã');

  assert.equal(res.dias[4].data, '2027-01-02');
  assert.deepEqual(res.dias[4].itens.map(i => `${i.tipo} ${i.hora}`), ['confession 09:00']);

  assert.equal(res.dias[5].data, '2027-01-03');
  assert.deepEqual(res.dias[5].itens.map(i => `${i.tipo} ${i.hora}`), ['confession 09:00', 'mass 18:00']);

  assert.equal(res.dias[6].data, '2027-01-04');
  assert.deepEqual(res.dias[6].itens.map(i => `${i.tipo} ${i.hora}`), ['mass 12:30']);

  assert.equal(res.proxima.tipo, 'mass');
  assert.equal(res.proxima.hora, '12:30');
  assert.equal(res.proxima.data, '2026-12-29');
  assert.equal(res.proxima.rotuloDia, 'Hoje');
  assert.equal(res.proxima.rotuloTipo, 'Missa');
});

test('proxima ignora horário de hoje que já passou', () => {
  const igreja = {
    timezone: 'America/Sao_Paulo',
    services: [{ kind: 'mass', rrule: 'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR', startTime: '12:30' }]
  };
  const res = Core.expandirHorarios(igreja, new Date('2026-12-29T17:00:00Z'), 7);

  assert.deepEqual(res.dias[0].itens.map(i => i.hora), ['12:30']);
  assert.equal(res.proxima.data, '2026-12-30');
  assert.equal(res.proxima.rotuloDia, 'Amanhã');
  assert.equal(res.proxima.hora, '12:30');
});

test('usa o fuso da igreja para definir hoje e amanhã', () => {
  const igreja = { services: [{ kind: 'mass', rrule: 'FREQ=WEEKLY;BYDAY=WE', startTime: '19:00' }] };
  const agora = new Date('2026-12-30T03:30:00Z');

  const sp = Core.expandirHorarios({ ...igreja, timezone: 'America/Sao_Paulo' }, agora, 3);
  assert.equal(sp.dias[0].data, '2026-12-30');
  assert.equal(sp.dias[0].rotulo, 'Hoje');
  assert.deepEqual(sp.dias[0].itens.map(i => i.hora), ['19:00']);
  assert.equal(sp.proxima.data, '2026-12-30');

  const ma = Core.expandirHorarios({ ...igreja, timezone: 'America/Manaus' }, agora, 3);
  assert.equal(ma.dias[0].data, '2026-12-29');
  assert.equal(ma.dias[0].rotulo, 'Hoje');
  assert.deepEqual(ma.dias[0].itens, []);
  assert.equal(ma.dias[1].data, '2026-12-30');
  assert.equal(ma.dias[1].rotulo, 'Amanhã');
  assert.deepEqual(ma.dias[1].itens.map(i => i.hora), ['19:00']);
  assert.equal(ma.proxima.rotuloDia, 'Amanhã');
});

test('respeita exdate e rdate', () => {
  const igreja = {
    timezone: 'America/Sao_Paulo',
    services: [
      { kind: 'mass', rrule: 'FREQ=WEEKLY;BYDAY=TU', startTime: '19:00', exdate: 'EXDATE:20261229T190000' },
      { kind: 'adoration', rrule: 'FREQ=WEEKLY;BYDAY=TU', startTime: '18:00', rdate: 'RDATE:20261231T100000' }
    ]
  };
  const res = Core.expandirHorarios(igreja, new Date('2026-12-28T12:00:00Z'), 10);
  const porData = Object.fromEntries(res.dias.map(d => [d.data, d.itens.map(i => `${i.tipo} ${i.hora}`)]));

  assert.deepEqual(porData['2026-12-29'], ['adoration 18:00']);
  assert.deepEqual(porData['2026-12-31'], ['adoration 10:00']);
  assert.deepEqual(porData['2027-01-05'], ['adoration 18:00', 'mass 19:00']);
  assert.equal(res.proxima.tipo, 'adoration');
  assert.equal(res.proxima.data, '2026-12-29');
  assert.equal(res.proxima.hora, '18:00');
});

test('ignora serviços com regra inválida sem derrubar os demais', () => {
  const igreja = {
    timezone: 'America/Sao_Paulo',
    services: [
      { kind: 'mass', rrule: 'FREQ=NADA;BYDAY=XX', startTime: '08:00' },
      { kind: 'mass', rrule: '', startTime: '09:00' },
      { kind: 'mass', rrule: 'FREQ=WEEKLY;BYDAY=XX', startTime: '10:00' },
      { kind: 'mass', rrule: 'ISTO_NAO_E_REGRA', startTime: '11:00' },
      { kind: 'mass', rrule: 'FREQ=WEEKLY;BYDAY=TU', startTime: '19:00' }
    ]
  };
  const res = Core.expandirHorarios(igreja, new Date('2026-12-29T10:00:00Z'), 3);

  assert.deepEqual(res.dias[0].itens.map(i => `${i.tipo} ${i.hora}`), ['mass 19:00']);
});

test('proximaCelebracao encontra ocorrência além de 7 dias e filtra por tipo', () => {
  const igreja = {
    timezone: 'America/Sao_Paulo',
    services: [
      { kind: 'mass', rrule: 'FREQ=MONTHLY;BYMONTHDAY=15', startTime: '10:00' },
      { kind: 'confession', rrule: 'FREQ=WEEKLY;BYDAY=FR', startTime: '16:00' }
    ]
  };
  const agora = new Date('2026-12-29T10:00:00Z');

  const p = Core.proximaCelebracao(igreja, agora, 'mass');
  assert.equal(p.data, '2027-01-15');
  assert.equal(p.tipo, 'mass');
  assert.equal(p.hora, '10:00');

  const c = Core.proximaCelebracao(igreja, agora, 'confession');
  assert.equal(c.data, '2027-01-01');
  assert.equal(c.hora, '16:00');

  const qualquer = Core.proximaCelebracao(igreja, agora);
  assert.equal(qualquer.data, '2027-01-01');
  assert.equal(qualquer.tipo, 'confession');

  assert.equal(Core.proximaCelebracao(igreja, agora, 'adoration'), null);
});

test('mesclarIgrejas deduplica por id e mantém a versão da API', () => {
  const api = [{ id: 'a', name: 'Da API' }];
  const fallback = [
    { id: 'a', name: 'Do fallback' },
    { id: 'b', name: 'Só fallback' },
    { name: 'Sem Id', city: 'Cidade', lat: -20.8, lng: -49.3 }
  ];

  const res = Core.mesclarIgrejas(api, fallback);
  assert.equal(res.length, 3);
  assert.equal(res[0].name, 'Da API');
  assert.equal(res[1].name, 'Só fallback');
  assert.equal(res[2].id, 'sem-id-cidade');
});

test('calcula distância e formata', () => {
  assert.equal(Core.distanciaKm(-20.8119, -49.3767, -20.8119, -49.3767), 0);

  const spRio = Core.distanciaKm(-23.5505, -46.6333, -22.9068, -43.1729);
  assert.ok(spRio > 350 && spRio < 365, `esperado ~357-361 km, veio ${spRio}`);

  assert.equal(Core.formatarDistancia(0.85), '850 m');
  assert.equal(Core.formatarDistancia(1.24), '1,2 km');
  assert.equal(Core.formatarDistancia(0), '0 m');
});

test('mapeia tipos e campos do serviço para o item', () => {
  assert.equal(Core.rotuloTipo('mass'), 'Missa');
  assert.equal(Core.rotuloTipo('confession'), 'Confissão');
  assert.equal(Core.rotuloTipo('adoration'), 'Adoração');
  assert.equal(Core.rotuloTipo('procissao'), 'Outros');

  const res = Core.expandirHorarios({
    timezone: 'America/Sao_Paulo',
    services: [{
      kind: 'mass',
      rrule: 'FREQ=WEEKLY;BYDAY=SU',
      startTime: '10:00',
      heldAsWordCelebration: 'always',
      note: 'Na capela',
      locationNote: 'Salão'
    }]
  }, new Date('2026-12-29T10:00:00Z'), 6);

  const item = res.dias[5].itens[0];
  assert.equal(res.dias[5].data, '2027-01-03');
  assert.equal(item.celebracaoPalavra, 'always');
  assert.equal(item.nota, 'Na capela');
  assert.equal(item.local, 'Salão');
});
