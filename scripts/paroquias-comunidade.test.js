'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Comunidade = require('../paginas/paroquias-comunidade.js');

const LINHA = {
  id: '11111111-1111-1111-1111-111111111111',
  kind: 'chapel',
  name: 'Capela São José',
  address: 'Rua A, 10',
  city: 'Campinas',
  region: 'SP',
  lat: -22.9,
  lng: -47.06,
  phone: '19 3232-0000',
  url: 'https://exemplo.org',
  services: [
    { kind: 'mass', startTime: '19:00', rrule: 'FREQ=WEEKLY;BYDAY=SU' },
    { kind: 'mass', startTime: '99:99', rrule: 'FREQ=WEEKLY;BYDAY=SU' },
    { kind: 'outro', startTime: '08:00', rrule: 'FREQ=WEEKLY;BYDAY=SU' },
    { kind: 'mass', startTime: '08:00', rrule: 'FREQ=SECONDLY' },
    { kind: 'mass', startTime: '08:00', rrule: 'FREQ=WEEKLY;BYDAY=SU', note: 'x'.repeat(201) }
  ],
  notes: 'Capela nova',
  created_at: '2026-12-29T15:00:00Z'
};

const DADOS_VALIDOS = {
  kind: 'parish',
  name: 'Paróquia Nova',
  address: '',
  city: 'São José do Rio Preto',
  region: 'SP',
  phone: '',
  url: '',
  notes: '',
  lat: -20.81,
  lng: -49.37,
  horarios: []
};

function criarClienteFalso(opcoes) {
  opcoes = opcoes || {};
  const chamadas = { selects: [], inserts: [], updates: [], pedidos: [] };
  const client = {
    from(tabela) {
      if (tabela === 'community_church_update_requests') {
        return {
          insert(payload) {
            chamadas.pedidos.push({ tabela, payload });
            return Promise.resolve({ error: opcoes.erroPedido || null });
          }
        };
      }
      return {
        select(colunas) {
          return {
            order(coluna, ordenacao) {
              return {
                limit(n) {
                  chamadas.selects.push({ tabela, colunas, coluna, ordenacao, n });
                  if (opcoes.erroSelect) return Promise.resolve({ data: null, error: opcoes.erroSelect });
                  return Promise.resolve({ data: opcoes.linhas || [], error: null });
                }
              };
            }
          };
        },
        insert(payload) {
          chamadas.inserts.push({ tabela, payload });
          return {
            select() {
              return {
                single() {
                  if (opcoes.erroInsert) return Promise.resolve({ data: null, error: opcoes.erroInsert });
                  return Promise.resolve({
                    data: Object.assign({ id: 'novo-id', created_at: '2026-12-29T16:00:00Z' }, payload),
                    error: null
                  });
                }
              };
            }
          };
        },
        update(payload) {
          const registro = { tabela, payload };
          chamadas.updates.push(registro);
          return {
            eq(coluna, valor) {
              registro.alvo = { coluna, valor };
              return {
                select() {
                  return {
                    single() {
                      if (opcoes.erroUpdate) return Promise.resolve({ data: null, error: opcoes.erroUpdate });
                      return Promise.resolve({
                        data: Object.assign({ id: valor, created_at: '2026-12-29T16:00:00Z', created_by: 'user-1' }, payload),
                        error: null
                      });
                    }
                  };
                }
              };
            }
          };
        }
      };
    }
  };
  return { client, chamadas };
}

test('mapearRegistro converte linha do banco em igreja e descarta serviços inválidos', () => {
  const igreja = Comunidade.mapearRegistro(LINHA);
  assert.equal(igreja.id, 'comunidade-' + LINHA.id);
  assert.equal(igreja.name, 'Capela São José');
  assert.equal(igreja.address, 'Rua A, 10');
  assert.equal(igreja.city, 'Campinas');
  assert.equal(igreja.region, 'SP');
  assert.equal(igreja.lat, -22.9);
  assert.equal(igreja.lng, -47.06);
  assert.equal(igreja.timezone, 'America/Sao_Paulo');
  assert.equal(igreja.phoneE164, '19 3232-0000');
  assert.equal(igreja.url, 'https://exemplo.org');
  assert.deepEqual(igreja.services, [{ kind: 'mass', startTime: '19:00', rrule: 'FREQ=WEEKLY;BYDAY=SU' }]);
  assert.equal(igreja.hasStructuredSchedule, true);
  assert.deepEqual(igreja.texts, [{ kind: 'outros', rawText: 'Capela nova' }]);
  assert.equal(igreja.lastVerifiedAt, '2026-12-29T15:00:00Z');
  assert.equal(igreja.verifiedSource, 'community');
  assert.equal(igreja.community, true);
  assert.equal(igreja.communityKind, 'chapel');
  assert.equal(igreja.createdAt, '2026-12-29T15:00:00Z');
});

test('mapearRegistro devolve null para linha incompleta e textos vazios sem notes', () => {
  assert.equal(Comunidade.mapearRegistro(null), null);
  assert.equal(Comunidade.mapearRegistro({ name: 'X', city: 'Y', lat: 0, lng: 0 }), null);
  assert.equal(Comunidade.mapearRegistro(Object.assign({}, LINHA, { lat: 'abc' })), null);
  const semNotas = Comunidade.mapearRegistro(Object.assign({}, LINHA, { notes: null, services: [], kind: 'parish', address: null }));
  assert.deepEqual(semNotas.texts, []);
  assert.equal(semNotas.hasStructuredSchedule, false);
  assert.equal(semNotas.communityKind, 'parish');
  assert.equal(semNotas.address, '');
  assert.equal(semNotas.phoneE164, '19 3232-0000');
  assert.equal(semNotas.community, true);
});

test('validarFormulario aceita dados válidos e lista mensagens exatas para vazios', () => {
  assert.deepEqual(Comunidade.validarFormulario(DADOS_VALIDOS), []);
  assert.deepEqual(Comunidade.validarFormulario({}), [
    'Escolha paróquia ou capela.',
    'Informe o nome (2 a 160 caracteres).',
    'Informe a cidade (2 a 100 caracteres).',
    'Escolha uma UF válida.',
    'Escolha a localização no mapa ou localize pelo endereço.'
  ]);
});

test('validarFormulario rejeita url, limites de tamanho e horários inválidos', () => {
  assert.deepEqual(
    Comunidade.validarFormulario(Object.assign({}, DADOS_VALIDOS, { url: 'ftp://x' })),
    ['Informe um site começando com http:// ou https://.']
  );
  assert.deepEqual(
    Comunidade.validarFormulario(Object.assign({}, DADOS_VALIDOS, {
      horarios: [{ kind: 'mass', dias: 'XX', hora: '25:00' }]
    })),
    ['Horário 1 inválido.']
  );
  const trintaEUm = [];
  for (let i = 0; i < 31; i++) trintaEUm.push({ kind: 'mass', dias: 'SU', hora: '08:00' });
  assert.deepEqual(
    Comunidade.validarFormulario(Object.assign({}, DADOS_VALIDOS, { horarios: trintaEUm })),
    ['Adicione no máximo 30 horários.']
  );
  assert.deepEqual(
    Comunidade.validarFormulario(Object.assign({}, DADOS_VALIDOS, { phone: '1'.repeat(31) })),
    ['O telefone deve ter até 30 caracteres.']
  );
  assert.deepEqual(
    Comunidade.validarFormulario(Object.assign({}, DADOS_VALIDOS, { notes: 'n'.repeat(1001) })),
    ['As observações devem ter até 1000 caracteres.']
  );
  assert.deepEqual(
    Comunidade.validarFormulario(Object.assign({}, DADOS_VALIDOS, { address: 'a'.repeat(201) })),
    ['O endereço deve ter até 200 caracteres.']
  );
  assert.deepEqual(
    Comunidade.validarFormulario(Object.assign({}, DADOS_VALIDOS, { lat: -40, lng: -49 })),
    ['Escolha a localização no mapa ou localize pelo endereço.']
  );
  assert.deepEqual(
    Comunidade.validarFormulario(Object.assign({}, DADOS_VALIDOS, { lat: null, lng: null })),
    ['Escolha a localização no mapa ou localize pelo endereço.']
  );
  assert.deepEqual(
    Comunidade.validarFormulario(Object.assign({}, DADOS_VALIDOS, { horarios: [{ kind: 'mass', dias: 'SU', hora: '' }] })),
    ['Horário 1 inválido.']
  );
});

test('montarServicos converte dias e horários em rrules semanais', () => {
  assert.deepEqual(Comunidade.montarServicos([
    { kind: 'mass', dias: 'todos', hora: '18:00' },
    { kind: 'confession', dias: 'seg-sex', hora: '09:00' },
    { kind: 'adoration', dias: 'seg-sab', hora: '15:00' },
    { kind: 'mass', dias: 'SU', hora: '10:00' }
  ]), [
    { kind: 'mass', startTime: '18:00', rrule: 'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR,SA,SU' },
    { kind: 'confession', startTime: '09:00', rrule: 'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR' },
    { kind: 'adoration', startTime: '15:00', rrule: 'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR,SA' },
    { kind: 'mass', startTime: '10:00', rrule: 'FREQ=WEEKLY;BYDAY=SU' }
  ]);
});

test('comporIgrejas filtra comunidades pela área e não duplica ids', () => {
  const ember = [{ id: 'ember-1' }, { id: 'comunidade-dup' }];
  const comunidades = [
    { id: 'comunidade-dentro', lat: -20.5, lng: -49.5, name: 'Dentro' },
    { id: 'comunidade-fora', lat: -25, lng: -45, name: 'Fora' },
    { id: 'comunidade-dup', lat: -20.5, lng: -49.5, name: 'Duplicada' }
  ];
  const resultado = Comunidade.comporIgrejas(ember, comunidades, {
    limites: { oeste: -50, sul: -21, leste: -49, norte: -20 }
  });
  assert.deepEqual(resultado.map((ig) => ig.id), ['ember-1', 'comunidade-dup', 'comunidade-dentro']);
  assert.equal(ember.length, 2);
  assert.equal(Comunidade.comporIgrejas(ember, comunidades).length, 2);
});

test('comporIgrejas em modo perto filtra por raio e calcula distanceKm', () => {
  const usuario = { lat: -22.9, lng: -47.06 };
  const comunidades = [
    { id: 'comunidade-perto', lat: -22.91, lng: -47.07, name: 'Perto' },
    { id: 'comunidade-longe', lat: -20.81, lng: -49.37, name: 'Longe' }
  ];
  const resultado = Comunidade.comporIgrejas([{ id: 'ember-1' }], comunidades, { usuario, raioKm: 25 });
  assert.equal(resultado.length, 2);
  const perto = resultado[1];
  assert.equal(perto.id, 'comunidade-perto');
  assert.equal(typeof perto.distanceKm, 'number');
  assert.ok(perto.distanceKm >= 0 && perto.distanceKm <= 25);
  assert.equal(comunidades[0].distanceKm, undefined);
});

test('salvar valida, insere no Supabase e adiciona ao cache', async () => {
  const falso = criarClienteFalso();
  Comunidade.configurar({ client: falso.client });
  const igreja = await Comunidade.salvar(DADOS_VALIDOS);
  assert.equal(falso.chamadas.inserts.length, 1);
  assert.equal(falso.chamadas.inserts[0].tabela, 'community_churches');
  assert.deepEqual(falso.chamadas.inserts[0].payload, {
    kind: 'parish',
    name: 'Paróquia Nova',
    address: null,
    city: 'São José do Rio Preto',
    region: 'SP',
    lat: -20.81,
    lng: -49.37,
    phone: null,
    url: null,
    notes: null,
    services: []
  });
  assert.equal(igreja.id, 'comunidade-novo-id');
  assert.equal(igreja.community, true);
  assert.deepEqual(Comunidade.listar().map((ig) => ig.id), ['comunidade-novo-id']);
});

test('salvar rejeita sem cliente e rejeita dados inválidos sem inserir', async () => {
  Comunidade.configurar({ client: null });
  await assert.rejects(() => Comunidade.salvar(DADOS_VALIDOS), /Cadastro indisponível neste momento\./);

  const falso = criarClienteFalso();
  Comunidade.configurar({ client: falso.client });
  await assert.rejects(() => Comunidade.salvar({}), (erro) => {
    assert.equal(Array.isArray(erro.mensagens), true);
    assert.equal(erro.mensagens.length, 5);
    return true;
  });
  assert.equal(falso.chamadas.inserts.length, 0);
});

test('carregar consulta tabela pública, mapeia linhas e tolera falhas', async () => {
  Comunidade.configurar({ client: null });
  assert.deepEqual(await Comunidade.carregar(), []);
  assert.deepEqual(Comunidade.listar(), []);

  const falso = criarClienteFalso({ linhas: [LINHA] });
  Comunidade.configurar({ client: falso.client });
  const lista = await Comunidade.carregar();
  assert.equal(lista.length, 1);
  assert.equal(lista[0].id, 'comunidade-' + LINHA.id);
  assert.deepEqual(falso.chamadas.selects[0], {
    tabela: 'community_churches',
    colunas: '*',
    coluna: 'created_at',
    ordenacao: { ascending: false },
    n: 1000
  });

  const originalWarn = console.warn;
  let avisos = 0;
  console.warn = () => { avisos++; };
  try {
    const falho = criarClienteFalso({
      erroSelect: { message: 'relation "public.community_churches" does not exist' }
    });
    Comunidade.configurar({ client: falho.client });
    assert.deepEqual(await Comunidade.carregar(), []);
    assert.deepEqual(Comunidade.listar(), []);
    assert.equal(avisos, 1);
  } finally {
    console.warn = originalWarn;
  }
});

test('mensagemErroSupabase traduz sessão, validação, rede e erro genérico', () => {
  assert.equal(Comunidade.mensagemErroSupabase({ status: 401 }), 'Sua sessão expirou. Entre novamente para registrar.');
  assert.equal(Comunidade.mensagemErroSupabase({ code: '23514' }), 'Confira os dados informados e tente novamente.');
  assert.equal(
    Comunidade.mensagemErroSupabase({ name: 'TypeError', message: 'Failed to fetch' }),
    'Não foi possível salvar agora. Verifique sua conexão e tente novamente.'
  );
  assert.equal(Comunidade.mensagemErroSupabase({}), 'Não foi possível salvar agora. Tente novamente.');
});

test('mapearRegistro mapeia created_by para createdBy', () => {
  const igreja = Comunidade.mapearRegistro(Object.assign({}, LINHA, { created_by: 'user-1' }));
  assert.equal(igreja.createdBy, 'user-1');
  const semDono = Comunidade.mapearRegistro(Object.assign({}, LINHA, { created_by: null }));
  assert.equal(semDono.createdBy, null);
});

test('podeEditar só permite o dono de registro da comunidade', () => {
  const igreja = { community: true, createdBy: 'user-1' };
  assert.equal(Comunidade.podeEditar(igreja, 'user-1'), true);
  assert.equal(Comunidade.podeEditar(igreja, 'user-2'), false);
  assert.equal(Comunidade.podeEditar(igreja, null), false);
  assert.equal(Comunidade.podeEditar({ community: false, createdBy: 'user-1' }, 'user-1'), false);
  assert.equal(Comunidade.podeEditar({ community: true, createdBy: null }, 'user-1'), false);
  assert.equal(Comunidade.podeEditar(null, 'user-1'), false);
});

test('servicosParaHorarios converte grupos, dia unico, BYDAY bruto e preserva notas', () => {
  assert.deepEqual(Comunidade.servicosParaHorarios([
    { kind: 'mass', startTime: '18:00', rrule: 'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR,SA,SU' },
    { kind: 'confession', startTime: '09:00', rrule: 'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR' },
    { kind: 'adoration', startTime: '15:00', rrule: 'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR,SA' },
    { kind: 'mass', startTime: '10:00', rrule: 'FREQ=WEEKLY;BYDAY=SU', note: 'Só domingos', locationNote: 'Salão' },
    { kind: 'mass', startTime: '08:00', rrule: 'FREQ=WEEKLY;BYDAY=WE,MO,WE' },
    { kind: 'mass', startTime: '99:99', rrule: 'FREQ=WEEKLY;BYDAY=SU' }
  ]), [
    { kind: 'mass', dias: 'todos', hora: '18:00' },
    { kind: 'confession', dias: 'seg-sex', hora: '09:00' },
    { kind: 'adoration', dias: 'seg-sab', hora: '15:00' },
    { kind: 'mass', dias: 'SU', hora: '10:00', note: 'Só domingos', locationNote: 'Salão' },
    { kind: 'mass', dias: 'MO,WE', hora: '08:00' }
  ]);
  assert.deepEqual(Comunidade.servicosParaHorarios(null), []);
});

test('montarServicos e validarFormulario aceitam BYDAY bruto e notas validas', () => {
  assert.deepEqual(Comunidade.montarServicos([
    { kind: 'mass', dias: 'WE,MO,WE', hora: '08:00', note: 'Só domingos', locationNote: 'Salão' },
    { kind: 'mass', dias: 'XX', hora: '09:00' },
    { kind: 'mass', dias: 'SU', hora: '10:00', note: '' }
  ]), [
    { kind: 'mass', startTime: '08:00', rrule: 'FREQ=WEEKLY;BYDAY=MO,WE', note: 'Só domingos', locationNote: 'Salão' },
    { kind: 'mass', startTime: '10:00', rrule: 'FREQ=WEEKLY;BYDAY=SU' }
  ]);
  assert.deepEqual(Comunidade.validarFormulario(Object.assign({}, DADOS_VALIDOS, {
    horarios: [{ kind: 'mass', dias: 'MO,WE', hora: '08:00' }]
  })), []);
  assert.deepEqual(Comunidade.validarFormulario(Object.assign({}, DADOS_VALIDOS, {
    horarios: [{ kind: 'mass', dias: 'MO,WE', hora: '08:00', note: 'x'.repeat(201) }]
  })), ['Horário 1 inválido.']);
  assert.deepEqual(Comunidade.validarFormulario(Object.assign({}, DADOS_VALIDOS, {
    horarios: [{ kind: 'mass', dias: 'MO,WE', hora: '08:00', locationNote: 'x'.repeat(201) }]
  })), ['Horário 1 inválido.']);
});

test('validarPedido e mensagens de erro do pedido', () => {
  assert.deepEqual(Comunidade.validarPedido({ id: 'ember-1', name: 'Paróquia X' }, 'Os horários mudaram.'), []);
  assert.deepEqual(Comunidade.validarPedido({}, 'curta'), [
    'Paróquia inválida para o pedido.',
    'Descreva o que precisa ser atualizado (10 a 1000 caracteres).'
  ]);
  assert.deepEqual(Comunidade.validarPedido({ id: 'x'.repeat(501), name: 'X' }, 'x'.repeat(1001)), [
    'Paróquia inválida para o pedido.',
    'Descreva o que precisa ser atualizado (10 a 1000 caracteres).'
  ]);
  assert.equal(Comunidade.mensagemErroSupabase({ status: 401 }, 'editar'), 'Sua sessão expirou. Entre novamente para editar.');
  assert.equal(Comunidade.mensagemErroSupabase({ status: 401 }), 'Sua sessão expirou. Entre novamente para registrar.');
  assert.equal(Comunidade.mensagemErroPedidoSupabase({ status: 401 }), 'Sua sessão expirou. Entre novamente para enviar o pedido.');
  assert.equal(Comunidade.mensagemErroPedidoSupabase({ code: '23514' }), 'Confira a mensagem e tente novamente.');
  assert.equal(Comunidade.mensagemErroPedidoSupabase({ code: 'PGRST205' }), 'Envio de pedido indisponível neste momento. Tente novamente mais tarde.');
  assert.equal(Comunidade.mensagemErroPedidoSupabase({ code: '42P01' }), 'Envio de pedido indisponível neste momento. Tente novamente mais tarde.');
  assert.equal(Comunidade.mensagemErroPedidoSupabase({ name: 'TypeError', message: 'Failed to fetch' }), 'Não foi possível enviar agora. Verifique sua conexão e tente novamente.');
  assert.equal(Comunidade.mensagemErroPedidoSupabase({}), 'Não foi possível enviar agora. Tente novamente.');
});

const PAYLOAD_ESPERADO = {
  kind: 'parish',
  name: 'Paróquia Nova',
  address: null,
  city: 'São José do Rio Preto',
  region: 'SP',
  lat: -20.81,
  lng: -49.37,
  phone: null,
  url: null,
  notes: null,
  services: []
};

test('atualizar valida, atualiza pelo id sem prefixo, preserva dono e substitui no cache', async () => {
  const falso = criarClienteFalso({ linhas: [Object.assign({}, LINHA, { created_by: 'user-1' })] });
  Comunidade.configurar({ client: falso.client });
  await Comunidade.carregar();
  const igreja = await Comunidade.atualizar('comunidade-' + LINHA.id, DADOS_VALIDOS);
  assert.equal(falso.chamadas.updates.length, 1);
  assert.equal(falso.chamadas.updates[0].tabela, 'community_churches');
  assert.deepEqual(falso.chamadas.updates[0].payload, PAYLOAD_ESPERADO);
  assert.deepEqual(falso.chamadas.updates[0].alvo, { coluna: 'id', valor: LINHA.id });
  assert.equal(igreja.id, 'comunidade-' + LINHA.id);
  assert.equal(igreja.createdBy, 'user-1');
  assert.deepEqual(Comunidade.listar().map((ig) => ig.id), ['comunidade-' + LINHA.id]);
  assert.equal(Comunidade.listar()[0].name, 'Paróquia Nova');
  assert.equal(Comunidade.listar()[0].createdBy, 'user-1');
});

test('atualizar rejeita sem cliente, id vazio e dados invalidos sem chamar update', async () => {
  Comunidade.configurar({ client: null });
  await assert.rejects(() => Comunidade.atualizar('comunidade-x', DADOS_VALIDOS), /Cadastro indisponível neste momento\./);

  const falso = criarClienteFalso();
  Comunidade.configurar({ client: falso.client });
  await assert.rejects(() => Comunidade.atualizar('comunidade-', DADOS_VALIDOS), /Registro inválido\./);
  await assert.rejects(() => Comunidade.atualizar('comunidade-x', {}), (erro) => {
    assert.equal(Array.isArray(erro.mensagens), true);
    assert.equal(erro.mensagens.length, 5);
    return true;
  });
  assert.equal(falso.chamadas.updates.length, 0);
});

test('atualizar traduz sessao, permissao, tabela ausente e rede', async () => {
  const casos = [
    [{ status: 401 }, 'Sua sessão expirou. Entre novamente para editar.'],
    [{ code: '42501' }, 'Você não tem permissão para editar este registro.'],
    [{ code: 'PGRST116' }, 'Você não tem permissão para editar este registro.'],
    [{ status: 403 }, 'Você não tem permissão para editar este registro.'],
    [{ code: 'PGRST205' }, 'Edição indisponível neste momento. Tente novamente mais tarde.'],
    [{ code: '42P01' }, 'Edição indisponível neste momento. Tente novamente mais tarde.'],
    [{ name: 'TypeError', message: 'Failed to fetch' }, 'Não foi possível salvar agora. Verifique sua conexão e tente novamente.']
  ];
  for (const [erroUpdate, esperado] of casos) {
    const falso = criarClienteFalso({ erroUpdate });
    Comunidade.configurar({ client: falso.client });
    await assert.rejects(() => Comunidade.atualizar('comunidade-x', DADOS_VALIDOS), (erro) => {
      assert.equal(erro.message, esperado);
      return true;
    });
  }
});

test('enviarPedidoAtualizacao insere snapshot truncado e valida mensagem', async () => {
  const falso = criarClienteFalso();
  Comunidade.configurar({ client: falso.client });
  const ok = await Comunidade.enviarPedidoAtualizacao({
    id: 'ember-1', name: 'N'.repeat(350), address: 'A'.repeat(550),
    city: 'C'.repeat(250), region: 'R'.repeat(150)
  }, '  Os horários mudaram.  ');
  assert.equal(ok, true);
  assert.equal(falso.chamadas.pedidos.length, 1);
  const pedido = falso.chamadas.pedidos[0];
  assert.equal(pedido.tabela, 'community_church_update_requests');
  assert.equal(pedido.payload.church_id, 'ember-1');
  assert.equal(pedido.payload.church_name.length, 300);
  assert.equal(pedido.payload.church_address.length, 500);
  assert.equal(pedido.payload.church_city.length, 200);
  assert.equal(pedido.payload.church_region.length, 100);
  assert.equal(pedido.payload.message, 'Os horários mudaram.');
  assert.equal(Object.prototype.hasOwnProperty.call(pedido.payload, 'requested_by'), false);

  await assert.rejects(() => Comunidade.enviarPedidoAtualizacao({ id: 'ember-1', name: 'X' }, 'curta'), (erro) => {
    assert.deepEqual(erro.mensagens, ['Descreva o que precisa ser atualizado (10 a 1000 caracteres).']);
    return true;
  });
  assert.equal(falso.chamadas.pedidos.length, 1);
});

test('enviarPedidoAtualizacao sem cliente e com erro do Supabase', async () => {
  Comunidade.configurar({ client: null });
  await assert.rejects(() => Comunidade.enviarPedidoAtualizacao({ id: 'ember-1', name: 'X' }, 'Mensagem válida.'), /Envio de pedido indisponível neste momento\./);

  const casos = [
    [{ status: 401 }, 'Sua sessão expirou. Entre novamente para enviar o pedido.'],
    [{ code: 'PGRST205' }, 'Envio de pedido indisponível neste momento. Tente novamente mais tarde.'],
    [{ code: '23514' }, 'Confira a mensagem e tente novamente.'],
    [{}, 'Não foi possível enviar agora. Tente novamente.']
  ];
  for (const [erroPedido, esperado] of casos) {
    const falso = criarClienteFalso({ erroPedido });
    Comunidade.configurar({ client: falso.client });
    await assert.rejects(() => Comunidade.enviarPedidoAtualizacao({ id: 'ember-1', name: 'X' }, 'Mensagem válida.'), (erro) => {
      assert.equal(erro.message, esperado);
      return true;
    });
  }
});
