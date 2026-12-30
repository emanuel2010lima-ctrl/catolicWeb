'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Dados = require('../paginas/paroquias-dados.js');

function respostaFake(corpo, status = 200) {
  return Promise.resolve({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(corpo)
  });
}

function criarStorage() {
  const mapa = new Map();
  return {
    getItem: (k) => (mapa.has(k) ? mapa.get(k) : null),
    setItem: (k, v) => mapa.set(k, String(v)),
    removeItem: (k) => mapa.delete(k),
    _dump: () => Object.fromEntries(mapa)
  };
}

test('buscarPorArea consulta bbox em ordem oeste,sul,leste,norte com kind e limite', async () => {
  let urlChamada = null;
  Dados.configurar({
    storage: criarStorage(),
    agora: () => 1000,
    fetch: (url) => {
      urlChamada = url;
      return respostaFake({
        churches: [{ id: 'a' }],
        clusters: [{ id: '6', count: 10, lat: -20, lng: -49 }]
      });
    }
  });

  const res = await Dados.buscarPorArea(
    { oeste: -49.45, sul: -20.9, leste: -49.3, norte: -20.75 },
    { tipo: 'mass' }
  );

  assert.equal(
    urlChamada,
    'https://ember-mass-times.dpgu.workers.dev/churches?bbox=-49.45%2C-20.9%2C-49.3%2C-20.75&kind=mass&limit=100'
  );
  assert.deepEqual(res.igrejas, [{ id: 'a' }]);
  assert.equal(res.clusters.length, 1);
});

test('buscarPerto consulta near com raio/limite e devolve igrejas', async () => {
  let urlChamada = null;
  Dados.configurar({
    storage: null,
    agora: () => 1000,
    fetch: (url) => {
      urlChamada = url;
      return respostaFake({ churches: [{ id: 'x', distanceKm: 1.5 }] });
    }
  });

  const igrejas = await Dados.buscarPerto(-20.8119, -49.3767, { raioKm: 10, limite: 5 });

  assert.equal(
    urlChamada,
    'https://ember-mass-times.dpgu.workers.dev/churches/near?lat=-20.8119&lng=-49.3767&radiusKm=10&limit=5'
  );
  assert.equal(igrejas.length, 1);
  assert.equal(igrejas[0].distanceKm, 1.5);
});

test('traduz 429 em erro de limite e 404 em não encontrado', async () => {
  Dados.configurar({ storage: null, agora: () => 1000, fetch: () => respostaFake({}, 429) });
  await assert.rejects(() => Dados.buscarPerto(-20.8, -49.3), (erro) => erro.tipo === 'limite');

  Dados.configurar({ storage: null, agora: () => 1000, fetch: () => respostaFake({}, 404) });
  await assert.rejects(() => Dados.buscarIgreja('nao-existe'), (erro) => erro.tipo === 'nao_encontrado');
});

test('usa cache por 24h e busca de novo depois de expirar', async () => {
  const storage = criarStorage();
  let agora = 1000000;
  let chamadas = 0;
  Dados.configurar({
    storage,
    agora: () => agora,
    fetch: () => {
      chamadas++;
      return respostaFake({ churches: [{ id: 'a', name: 'v' + chamadas }] });
    }
  });

  const a = await Dados.buscarPorArea({ oeste: -50, sul: -21, leste: -49, norte: -20 });
  const b = await Dados.buscarPorArea({ oeste: -50, sul: -21, leste: -49, norte: -20 });
  assert.equal(chamadas, 1);
  assert.equal(b.igrejas[0].name, a.igrejas[0].name);

  agora += 24 * 60 * 60 * 1000 + 1;
  const c = await Dados.buscarPorArea({ oeste: -50, sul: -21, leste: -49, norte: -20 });
  assert.equal(chamadas, 2);
  assert.equal(c.igrejas[0].name, 'v2');
});

test('usa cache vencido quando a rede falha', async () => {
  const storage = criarStorage();
  let agora = 5000000;
  Dados.configurar({
    storage,
    agora: () => agora,
    fetch: () => respostaFake({ churches: [{ id: 'a', name: 'salva' }] })
  });
  await Dados.buscarPorArea({ oeste: -50, sul: -21, leste: -49, norte: -20 });

  agora += 48 * 60 * 60 * 1000;
  Dados.configurar({
    storage,
    agora: () => agora,
    fetch: () => Promise.reject(new TypeError('Failed to fetch'))
  });
  const res = await Dados.buscarPorArea({ oeste: -50, sul: -21, leste: -49, norte: -20 });
  assert.equal(res.igrejas[0].name, 'salva');
});

test('não grava no cache respostas com mais de 200 kB', async () => {
  const storage = criarStorage();
  Dados.configurar({
    storage,
    agora: () => 1000,
    fetch: () => respostaFake({ churches: [{ id: 'a', rawText: 'x'.repeat(250000) }] })
  });
  await Dados.buscarPorArea({ oeste: -50, sul: -21, leste: -49, norte: -20 });
  assert.deepEqual(Object.keys(storage._dump()), []);
});

test('buscarCidade usa Nominatim e converte boundingbox', async () => {
  let urlChamada = null;
  const headersChamados = [];
  Dados.configurar({
    storage: null,
    agora: () => 1000,
    fetch: (url, init) => {
      urlChamada = url;
      headersChamados.push(init && init.headers);
      return respostaFake([{
        display_name: 'Campinas, São Paulo, Brasil',
        lat: '-22.9053',
        lon: '-47.0653',
        boundingbox: ['-23.0', '-22.7', '-47.3', '-46.8']
      }]);
    }
  });

  const cidades = await Dados.buscarCidade('  Campinas  ');

  assert.equal(
    urlChamada,
    'https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=br&limit=5&q=Campinas'
  );
  assert.deepEqual(cidades, [{
    nome: 'Campinas, São Paulo, Brasil',
    lat: -22.9053,
    lng: -47.0653,
    caixa: { sul: -23, norte: -22.7, oeste: -47.3, leste: -46.8 }
  }]);
  assert.equal(headersChamados[0].Accept, 'application/json');
});

test('carregarFallback lê _meta e igrejas', async () => {
  Dados.configurar({
    storage: null,
    agora: () => 1000,
    fetch: () => respostaFake({ _meta: { fonte: 'Ember' }, igrejas: [{ id: 'a' }] })
  });
  const res = await Dados.carregarFallback();
  assert.equal(res.meta.fonte, 'Ember');
  assert.equal(res.igrejas.length, 1);
});

test('geocodificarEndereco consulta Nominatim e mapeia primeiro resultado', async () => {
  let urlChamada = null;
  Dados.configurar({
    storage: criarStorage(),
    agora: () => 1000,
    fetch: (url) => {
      urlChamada = url;
      return respostaFake([{ display_name: 'Praça da Sé, São Paulo - SP', lat: '-23.55', lon: '-46.63' }]);
    }
  });
  const res = await Dados.geocodificarEndereco('Praça da Sé, São Paulo, SP');
  assert.equal(
    urlChamada,
    'https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=br&limit=1&q=Pra%C3%A7a%20da%20S%C3%A9%2C%20S%C3%A3o%20Paulo%2C%20SP'
  );
  assert.deepEqual(res, { lat: -23.55, lng: -46.63, nome: 'Praça da Sé, São Paulo - SP' });
});

test('geocodificarEndereco usa cache na segunda chamada e resolve null quando não encontra', async () => {
  let chamadas = 0;
  Dados.configurar({
    storage: criarStorage(),
    agora: () => 1000,
    fetch: () => {
      chamadas++;
      return chamadas === 1
        ? respostaFake([{ display_name: 'Igreja X', lat: '-20.8', lon: '-49.3' }])
        : respostaFake([]);
    }
  });
  await Dados.geocodificarEndereco('Rua A, Campinas, SP');
  const segunda = await Dados.geocodificarEndereco('Rua A, Campinas, SP');
  assert.equal(chamadas, 1);
  assert.equal(segunda.lat, -20.8);
  assert.equal(await Dados.geocodificarEndereco('Lugar inexistente, SP'), null);
  assert.equal(await Dados.geocodificarEndereco('   '), null);
});
