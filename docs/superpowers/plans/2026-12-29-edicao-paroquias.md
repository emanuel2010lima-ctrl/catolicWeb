# Edição de Paróquias da Comunidade e Pedidos de Atualização — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Permitir que o dono de uma paróquia/capela cadastrada pela comunidade a edite (somente logado e com RLS por dono) e que usuários logados enviem pedidos de atualização ao dev para paróquias que não são da comunidade.

**Architecture:** Nova migração SQL adiciona policy de `update` em `community_churches` (dono via `auth.uid() = created_by`), trigger de validação também em update e a tabela `community_church_update_requests` (insert autenticado, sem leitura pública). `paroquias-comunidade.js` ganha helpers puros e chamadas `atualizar`/`enviarPedidoAtualizacao`. `paroquias-registro.js` vira criação/edição e um novo `paroquias-pedido.js` cuida do pedido; `paroquias.js` integra sessão, botões e recarga.

**Tech Stack:** HTML/CSS/JS vanilla (sem build), Bootstrap 5 + Font Awesome já presentes, Leaflet 1.9.4, `@supabase/supabase-js@2` via CDN, `node:test` (Node v24).

**Spec:** `docs/superpowers/specs/2026-12-29-edicao-paroquias-design.md`

## Global Constraints

- Site estático, sem `package.json` e sem dependências novas.
- Scripts novos/alterados em pt-BR, padrão existente: `paroquias-comunidade.js` UMD (Node + navegador); `paroquias-registro.js`, `paroquias-pedido.js` e `paroquias.js` IIFE no `window`/DOM.
- Não criar commits; mudanças ficam no working tree.
- Nunca expor leitura pública da tabela de pedidos; RLS é a garantia de permissão de edição (o botão na UI é só conveniência).
- Custo extra de rede na carga da página: no máximo `auth.getSession()` local, resolvido em paralelo com `Comunidade.carregar()`; nenhuma consulta nova por cartão.
- Reaproveitar as classes `.paroquias-registro*` de `paginas/paroquias.css` e as variáveis de tema existentes.
- Textos de UI em pt-BR com acentuação correta.

## Review Focus

1. Registro de outro usuário ou troca de `created_by` via API direta: update deve ser bloqueado pelo RLS (`using` + `with check`), não só pela UI. Verificação: Task 1 (`Select-String` nas policies/grants) e checklist da Task 6.
2. Paróquia do Ember/fallback com `region`/nome/endereço/cidade longos ou não-UF no pedido: o snapshot deve ser truncado nos limites da tabela e o insert nunca falhar por isso. Teste: Task 3 (`enviarPedidoAtualizacao` com strings longas).
3. Editar registro da comunidade com `note`/`locationNote` por horário ou `BYDAY` fora dos grupos fixos: nada pode ser perdido ao salvar. Teste: Task 2 e Task 3 (round-trip `servicosParaHorarios` → `montarServicos`).
4. Sessão expirada entre abrir o painel e salvar/enviar, ou RLS negando o update: mensagem amigável, formulário preservado, nenhum erro não tratado. Teste: Task 3 (mensagens) + checklist manual da Task 6.
5. Leitura pública da tabela de pedidos por usuário autenticado: deve ser negada (sem grant/policy de select), e o insert com `requested_by` de terceiro deve falhar. Verificação: Task 1 e checklist da Task 6.

---

### Task 1: Migração SQL de edição e pedidos

**Files:**
- Create: `supabase/migrations/20261229150000_community_church_edits_and_requests.sql`

**Interfaces:**
- Produces: policy `community_churches_update_own`; trigger `community_churches_validar_services` `before insert or update`; tabela `public.community_church_update_requests`; policy `community_church_update_requests_insert_own`.

- [ ] **Step 1: Criar a migração**

Conteúdo completo:

```sql
grant update on table public.community_churches to authenticated;

drop policy if exists community_churches_update_own on public.community_churches;
create policy community_churches_update_own
  on public.community_churches for update to authenticated
  using ((select auth.uid()) = created_by)
  with check ((select auth.uid()) = created_by);

drop trigger if exists community_churches_validar_services on public.community_churches;
create trigger community_churches_validar_services
  before insert or update on public.community_churches
  for each row execute function public.community_churches_validar_services();

create table if not exists public.community_church_update_requests (
  id uuid primary key default gen_random_uuid(),
  requested_by uuid not null default auth.uid() references auth.users(id) on delete cascade,
  church_id text not null check (char_length(church_id) between 1 and 500),
  church_name text not null check (char_length(church_name) between 1 and 300),
  church_address text check (church_address is null or char_length(church_address) <= 500),
  church_city text check (church_city is null or char_length(church_city) <= 200),
  church_region text check (church_region is null or char_length(church_region) <= 100),
  message text not null check (char_length(message) between 10 and 1000),
  created_at timestamptz not null default now()
);

revoke all on table public.community_church_update_requests from anon, authenticated;
grant insert on table public.community_church_update_requests to authenticated;

alter table public.community_church_update_requests enable row level security;

drop policy if exists community_church_update_requests_insert_own on public.community_church_update_requests;
create policy community_church_update_requests_insert_own
  on public.community_church_update_requests for insert to authenticated
  with check ((select auth.uid()) = requested_by);
```

- [ ] **Step 2: Conferir a migração**

Run:
```
Select-String -Path supabase/migrations/20261229150000_community_church_edits_and_requests.sql -Pattern 'grant update on table public.community_churches','community_churches_update_own','with check \(\(select auth.uid\(\)\) = created_by\)','before insert or update','community_church_update_requests','revoke all on table public.community_church_update_requests','insert to authenticated'
```
Expected: todas as linhas correspondentes aparecem.

- [ ] **Step 3: Avisar o dono na entrega**

Registrar que a migração precisa ser colada no SQL Editor do projeto Supabase `jeabmxjrjqxoewmcxcgl`; o código tolera a migração ausente.

---

### Task 2: Helpers puros de edição/pedido em `paroquias-comunidade.js`

**Files:**
- Modify: `paginas/paroquias-comunidade.js`
- Test: `scripts/paroquias-comunidade.test.js`

**Interfaces:**
- Produces (exportados):
  - `podeEditar(igreja, usuarioId) -> boolean`
  - `servicosParaHorarios(services) -> [{ kind, dias, hora, note?, locationNote? }]`
  - `validarPedido(igreja, mensagem) -> string[]`
  - `mensagemErroPedidoSupabase(erro) -> string`
- Muda comportamento existente: `mapearRegistro(row)` ganha `createdBy`; `validarFormulario(dados)`/`montarServicos(horarios)` aceitam `dias` bruto (`BYDAY`) e `note`/`locationNote` (≤ 200).

- [ ] **Step 1: Escrever os testes que falham em `scripts/paroquias-comunidade.test.js`**

Acrescentar ao final do arquivo:

```js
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
```

- [ ] **Step 2: Rodar os testes e ver falhar**

Run: `node --test scripts/paroquias-comunidade.test.js`
Expected: FAIL (`podeEditar is not a function`, `servicosParaHorarios is not a function`, etc.).

- [ ] **Step 3: Implementar em `paginas/paroquias-comunidade.js`**

Detalhes fixos:

- Constantes novas: `var ORDEM_DIAS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];`, `var DIAS_BRUTO_RE = /^(SU|MO|TU|WE|TH|FR|SA)(,(SU|MO|TU|WE|TH|FR|SA))*$/;`, `var TABELA_PEDIDOS = 'community_church_update_requests';`.
- `normalizarByday(byday)`: separa por vírgula, filtra códigos válidos, remove duplicatas e ordena conforme `ORDEM_DIAS`, une por vírgula.
- `diaValido(dias)`: `true` se `dias` for chave de `DIAS_BYDAY` ou string que casa `DIAS_BRUTO_RE`.
- `notaValida(valor)`: `valor === undefined || valor === null || (typeof valor === 'string' && valor.length <= 200)`.
- `mapearRegistro`: acrescentar `createdBy: row.created_by || null`.
- `podeEditar(igreja, usuarioId)`: `!!(igreja && igreja.community && usuarioId && igreja.createdBy && String(igreja.createdBy) === String(usuarioId))`.
- `validarFormulario`: na linha de horário, trocar a validação de dias por `!diaValido(linha.dias)` e acrescentar `|| !notaValida(linha.note) || !notaValida(linha.locationNote)`.
- `montarServicos`: para cada linha válida, `byday = DIAS_BYDAY[linha.dias] || normalizarByday(linha.dias)`; montar `{ kind, startTime, rrule: 'FREQ=WEEKLY;BYDAY=' + byday }`; se `typeof linha.note === 'string' && linha.note.length` incluir `note`; idem `locationNote`.
- `servicosParaHorarios(services)`: usar `sanitizarServicos(services)`; para cada serviço extrair `BYDAY` da `rrule`; achar chave de grupo comparando conjuntos com `todos`/`seg-sex`/`seg-sab`; se nenhum grupo e houver 1 dia usar o código do dia; senão `normalizarByday`; devolver `{ kind, dias, hora: startTime }` + `note`/`locationNote` quando presentes no serviço sanitizado. Ignorar serviço sem `BYDAY` válido; manter ordem.
- `validarPedido(igreja, mensagem)`: `igreja = igreja || {}`; `id` = `String(igreja.id || '').trim()`; nome = `texto(igreja.name)`; erro de igreja se `!id || !nome || id.length > 500`; erro de mensagem se `texto(mensagem).length < 10 || > 1000` (mensagens exatas do teste).
- `mensagemErroSupabase(erro, acao)`: na condição de sessão, retornar `'Sua sessão expirou. Entre novamente para ' + (acao === 'editar' ? 'editar.' : 'registrar.')`; demais ramos iguais.
- `mensagemErroPedidoSupabase(erro)`: ramos na ordem do teste (sessão → 401/PGRST301 ou `/jwt|session/i`; 23514; `42P01`/`PGRST205`; rede `TypeError`/`/fetch|network/i`; genérica).
- Exportar `podeEditar`, `servicosParaHorarios`, `validarPedido`, `mensagemErroPedidoSupabase` no objeto de retorno.

- [ ] **Step 4: Rodar os testes e ver passar**

Run: `node --test scripts/paroquias-comunidade.test.js`
Expected: todos passam (incluindo os testes antigos).

---

### Task 3: `atualizar` e `enviarPedidoAtualizacao` em `paroquias-comunidade.js`

**Files:**
- Modify: `paginas/paroquias-comunidade.js`
- Test: `scripts/paroquias-comunidade.test.js`

**Interfaces:**
- Produces:
  - `atualizar(id, dados) -> Promise<igreja>` (rejeita `Error` com `mensagens: string[]` em validação; aceita id com ou sem prefixo `comunidade-`)
  - `enviarPedidoAtualizacao(igreja, mensagem) -> Promise<boolean>`
- Consumes: `validarFormulario`, `validarPedido`, `montarServicos`, `mapearRegistro`, `mensagemErroSupabase(erro, 'editar')`, `mensagemErroPedidoSupabase` da Task 2.

- [ ] **Step 1: Estender o cliente falso e escrever os testes que falham**

Em `scripts/paroquias-comunidade.test.js`, trocar `criarClienteFalso` para registrar também updates e pedidos:

```js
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
```

Acrescentar os testes:

```js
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
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `node --test scripts/paroquias-comunidade.test.js`
Expected: FAIL (`atualizar is not a function`, `enviarPedidoAtualizacao is not a function`).

- [ ] **Step 3: Implementar em `paginas/paroquias-comunidade.js`**

- Extrair `montarPayload(dados)` (usado por `salvar` e `atualizar`) com o mesmo payload de `salvar` (campos trimados, vazios → `null`, `services: montarServicos(dados.horarios)`).
- `mensagemErroAtualizacao(erro)` interno: `42501`/`PGRST116`/status 403 → `'Você não tem permissão para editar este registro.'`; `42P01`/`PGRST205` → `'Edição indisponível neste momento. Tente novamente mais tarde.'`; senão `mensagemErroSupabase(erro, 'editar')`.
- `atualizar(id, dados)`: sem cliente → rejeita `Error('Cadastro indisponível neste momento.')`; valida e rejeita com `mensagens`; `idBanco = String(id || '').replace(/^comunidade-/, '').trim()`, se vazio rejeita `Error('Registro inválido.')`; chama `cliente.from(TABELA).update(montarPayload(dados)).eq('id', idBanco).select().single()`; em erro (resposta com `error` ou rejeição) lança `Error(mensagemErroAtualizacao(erro))`; mapeia `data` (se null → `Error('Não foi possível salvar agora. Tente novamente.')`); substitui no `cache` o item de mesmo `id` (ou `unshift` se não existir) e retorna.
- `enviarPedidoAtualizacao(igreja, mensagem)`: sem cliente rejeita a mensagem do teste; valida com `validarPedido` e rejeita com `mensagens`; `limitar(valor, max)` = `texto(valor).slice(0, max)`; payload com `church_id: String(igreja.id)`, `church_name: limitar(igreja.name, 300)`, `church_address: limitar(igreja.address, 500) || null`, `church_city: limitar(igreja.city, 200) || null`, `church_region: limitar(igreja.region, 100) || null`, `message: texto(mensagem)`; `Promise.resolve(cliente.from(TABELA_PEDIDOS).insert(payload))`; se resposta com `error` ou rejeição lança `Error(mensagemErroPedidoSupabase(erro))`; senão retorna `true`.
- Exportar `atualizar` e `enviarPedidoAtualizacao`.

- [ ] **Step 4: Rodar toda a suíte Node e checagens de sintaxe**

Run:
```
node --test scripts/paroquias-core.test.js scripts/paroquias-dados.test.js scripts/paroquias-comunidade.test.js
node --check paginas/paroquias-comunidade.js
```
Expected: todos os testes passam; sem erro de sintaxe.

---

### Task 4: HTML/CSS e modo edição em `paroquias-registro.js`

**Files:**
- Modify: `paginas/paroquias.html`
- Modify: `paginas/paroquias.css`
- Modify: `paginas/paroquias-registro.js`

**Interfaces:**
- Consumes: `comunidade.servicosParaHorarios`, `comunidade.podeEditar`, `comunidade.atualizar`, `auth.auth.getSession`, `opcoes.aoEditar(igreja)`, `opcoes.aoAbrir()`.
- Produces: `window.ParoquiasRegistro.iniciar(opcoes)` retorna `{ abrir, fechar, abrirEdicao }`; IDs HTML `registro-permissao-aviso`.

- [ ] **Step 1: Atualizar `paginas/paroquias.html` (painel de registro)**

- Trocar o texto de `#registro-login-aviso` para:
  `Entre na sua conta para registrar ou editar uma paróquia ou capela. <a href="perfil.html">Entrar</a>`
- Adicionar, depois de `#registro-login-aviso` e antes de `#registro-indisponivel`:
  ```html
  <p id="registro-permissao-aviso" class="paroquias-registro-aviso" hidden>
      Você não tem permissão para editar este registro.
  </p>
  ```
- Manter todos os IDs e campos atuais.

- [ ] **Step 2: Atualizar `paginas/paroquias-registro.js`**

Alterações fixas:

- `iniciar(opcoes)`: ler `aoEditar` e `aoAbrir` (funções opcionais, default noop), `permissaoAviso = document.getElementById('registro-permissao-aviso')` e `titulo = document.getElementById('titulo-registro-paroquia')`.
- Estado novo: `var editandoId = null;`, `var tituloPadrao = 'Registrar paróquia ou capela';`, `var rotuloSalvarPadrao = 'Registrar';`.
- `mostrarApenas(secao)`: além de `login`/`indisponivel`/`form`, controlar `permissaoAviso.hidden = secao !== 'permissao'`.
- `rotuloDiasBruto(byday)`: mapear códigos `SU..SA` para `Domingo..Sábado` e juntar por `', '`; se vazio devolver `byday`.
- `criarLinhaHorario(valores)`:
  - `valores = valores || {}`;
  - para `selDias`: montar cópia de `OPCOES_DIAS`; se `valores.dias` existir e não estiver nas opções, acrescentar `[valores.dias, rotuloDiasBruto(valores.dias)]`; usar `preencherSelect(selDias, opcoes, valores.dias || 'todos')`;
  - para `selKind`: `preencherSelect(selKind, OPCOES_TIPO_SERVICO, valores.kind || 'mass')`;
  - `inputHora.value = valores.hora || ''`;
  - guardar notas nos atributos da linha: se `valores.note`/`valores.locationNote`, `linha.dataset.note = valores.note` / `linha.dataset.locationNote = valores.locationNote`.
- `coletarHorarios()`: devolver também `note: linha.dataset.note || ''` e `locationNote: linha.dataset.locationNote || ''`.
- `definirMarcadorEscolha()` (extrair do `aoClicarMapa`): limpa marcador anterior e desenha `L.circleMarker` com `lat`/`lng` atuais na `camadaEscolha`, usando `--accent` ou `#efc200`; `aoClicarMapa` chama essa função após definir coordenadas.
- `preencherEdicao(igreja)`:
  - `form.reset()`; `horarios.textContent = ''`; limpar marcador atual;
  - preencher `campoTipo` (`igreja.communityKind === 'chapel' ? 'chapel' : 'parish'`), `campoNome`, `campoEndereco`, `campoTelefone`, `campoCidade`, `campoUf = igreja.region || ''`, `campoSite`, `campoObservacoes` (usar `igreja.address || ''` etc.);
  - `definirCoordenadas(igreja.lat, igreja.lng)`; se coordenadas numéricas, `definirMarcadorEscolha()` e status `'Localização atual do registro. Ajuste pelo endereço ou mapa se precisar.'`, senão status padrão;
  - linhas = `comunidade && typeof comunidade.servicosParaHorarios === 'function' ? comunidade.servicosParaHorarios(igreja.services) : []`; para cada linha, `horarios.appendChild(criarLinhaHorario(linha))`; `atualizarBotaoAdicionarHorario()`.
- `entrarEmModoEdicao(igreja)`: `editandoId = igreja.id`; `preencherEdicao(igreja)`; se `titulo` → `'Editar paróquia ou capela'`; se `btnSalvar` → `'Salvar alterações'`; `mostrarApenas('form')`; focar nome.
- `sairDoModoEdicao()`: `editandoId = null`; `limparFormulario()`; restaurar `titulo`/`btnSalvar` para os padrões.
- `abrir()`: se `editandoId !== null` chamar `sairDoModoEdicao()`; chamar `aoAbrir()` (se função); seguir checagem de disponibilidade/sessão atual (`mostrarApenas('login')`/`'indisponivel'`/`'form'`).
- `abrirEdicao(igreja)`:
  - se `!igreja` return; `painel.hidden = false`; `botao.setAttribute('aria-expanded', 'true')`; `definirErro('')`; `definirStatus('')`; `aoAbrir()` se função;
  - se faltar `comunidade`/`dados`/`mapa`/`auth`/`getSession` → `mostrarApenas('indisponivel')`; return;
  - `auth.auth.getSession().then(...)`: se `painel.hidden` return; sem sessão → `mostrarApenas('login')`; se `!comunidade || typeof comunidade.podeEditar !== 'function' || !comunidade.podeEditar(igreja, sessao.user && sessao.user.id)` → `mostrarApenas('permissao')`; senão `entrarEmModoEdicao(igreja)`; focar primeiro campo. Em rejeição → `mostrarApenas('indisponivel')`.
- `fechar()`: `sairDoModoMapa()`; se `editandoId !== null` chamar `sairDoModoEdicao()`; esconder painel, `aria-expanded='false'`, limpar erro/status e focar `botao`.
- Submit:
  - capturar `var idEdicao = editandoId;` antes do envio;
  - `textoOriginal = btnSalvar ? btnSalvar.textContent : rotuloSalvarPadrao`;
  - durante envio: texto `idEdicao ? 'Salvando…' : 'Registrando…'`;
  - chamar `idEdicao ? comunidade.atualizar(idEdicao, dadosFormulario) : comunidade.salvar(dadosFormulario)`;
  - sucesso: restaurar `salvando`/botão; `sairDoModoMapa()`; se `idEdicao` chamar `fechar()` (que reseta edição) e depois `aoEditar(igreja)`; senão `limparFormulario(); fechar(); aoSalvar(igreja);`;
  - erro: manter dados, mostrar mensagem (`erro.mensagens.join(' ')` ou `erro.message` ou fallback) em `#registro-erro`.
- Retornar `{ abrir: abrir, fechar: fechar, abrirEdicao: abrirEdicao }`.

- [ ] **Step 3: Verificar sintaxe e IDs**

Run:
```
node --check paginas/paroquias-registro.js
Select-String -Path paginas/paroquias.html -Pattern 'registro-permissao-aviso','registrar ou editar'
```
Expected: sem erro de sintaxe; os padrões aparecem.

---

### Task 5: Módulo do painel de pedido `paroquias-pedido.js` e HTML/CSS

**Files:**
- Create: `paginas/paroquias-pedido.js`
- Modify: `paginas/paroquias.html`
- Modify: `paginas/paroquias.css`

**Interfaces:**
- Consumes: `comunidade.enviarPedidoAtualizacao(igreja, mensagem)`, `auth.auth.getSession`, `opcoes.aoEnviar(igreja)`, `opcoes.aoAbrir()`.
- Produces: `window.ParoquiasPedido = { iniciar: function (opcoes) { ... } }`; `iniciar` retorna `null` ou `{ abrir: abrir, fechar: fechar }`.

- [ ] **Step 1: Adicionar painel e script em `paginas/paroquias.html`**

Depois de `</section>` do `#painel-registro-paroquia` e antes de `<div class="paroquias-layout">`:

```html
<section id="painel-pedido-paroquia" class="paroquias-registro" aria-labelledby="titulo-pedido-paroquia" hidden>
    <div class="paroquias-registro-topo">
        <h2 id="titulo-pedido-paroquia" class="h4">Solicitar atualização ao desenvolvedor</h2>
        <button type="button" id="btn-fechar-pedido" class="paroquias-registro-fechar" aria-label="Fechar pedido">
            <i class="fa-solid fa-xmark" aria-hidden="true"></i>
        </button>
    </div>
    <p id="pedido-login-aviso" class="paroquias-registro-aviso" hidden>
        Entre na sua conta para enviar um pedido de atualização. <a href="perfil.html">Entrar</a>
    </p>
    <p id="pedido-indisponivel" class="paroquias-registro-aviso" hidden>
        Envio de pedido indisponível neste momento. Tente novamente mais tarde.
    </p>
    <form id="form-pedido-paroquia" class="paroquias-registro-form" novalidate hidden>
        <p id="pedido-contexto" class="paroquias-registro-dica paroquias-registro-observacoes"></p>
        <label class="paroquias-registro-campo paroquias-registro-observacoes" for="pedido-mensagem">
            <span>O que precisa ser atualizado? *</span>
            <textarea id="pedido-mensagem" maxlength="1000" rows="4" required placeholder="Ex.: Os horários das missas mudaram..."></textarea>
        </label>
        <p id="pedido-erro" class="paroquias-registro-erro" role="alert" hidden></p>
        <p id="pedido-status" class="paroquias-registro-status" role="status" aria-live="polite"></p>
        <div class="paroquias-registro-acoes">
            <button type="submit" class="paroquias-btn-primario" id="btn-enviar-pedido">Enviar pedido</button>
            <button type="button" class="paroquias-btn-secundario" id="btn-cancelar-pedido">Cancelar</button>
        </div>
    </form>
</section>
```

No fim do `<body>`, antes de `paroquias.js`, incluir:

```html
<script src="paroquias-pedido.js"></script>
```

- [ ] **Step 2: CSS mínimo em `paginas/paroquias.css`**

Acrescentar, reaproveitando as classes existentes:

```css
#form-pedido-paroquia {
    grid-template-columns: 1fr;
}
```

Se `.paroquias-registro-dica` estiver com margem que quebre o grid, usar apenas `grid-column: 1 / -1` (já coberto por `.paroquias-registro-observacoes`). Não criar variáveis de tema novas.

- [ ] **Step 3: Implementar `paginas/paroquias-pedido.js`**

- IIFE `(function (root) { 'use strict'; ... root.ParoquiasPedido = { iniciar: iniciar }; })(typeof window !== 'undefined' ? window : this);`
- `iniciar(opcoes)`: ler `painel = #painel-pedido-paroquia`, `form = #form-pedido-paroquia`; se faltar um dos dois retornar `null`; ler `loginAviso`, `indisponivel`, `contexto`, `mensagem`, `erroEl`, `statusEl`, `btnEnviar`, `btnCancelar`, `btnFechar`.
- Estado: `igrejaAtual`, `enviando`, `origemFoco`.
- Helpers `definirErro(texto)`, `definirStatus(texto)`, `mostrarApenas(secao)` (controla `login`/`indisponivel`/`form`).
- `contextoPedido(igreja)`: `'Local: ' + (igreja.name || 'Paróquia')` + `address`/`city`/`region` quando existirem, separados por `' — '` e cidade/UF por `' / '` (usar `textContent`).
- `abrir(igreja)`: guardar `igrejaAtual = igreja`, `origemFoco = document.activeElement`; mostrar painel; limpar erro/status/textarea; definir contexto; chamar `aoAbrir()`; se faltar `comunidade`/`auth`/`auth.auth`/`getSession` → `mostrarApenas('indisponivel')`; senão `getSession().then(...)` (se painel ainda visível): sem sessão → `mostrarApenas('login')`; com sessão → `mostrarApenas('form')` e focar `#pedido-mensagem`.
- `fechar()`: esconder painel, limpar erro/status/textarea, zerar `igrejaAtual`; devolver foco a `origemFoco` se `origemFoco && origemFoco.focus && document.contains(origemFoco)`.
- `btnFechar`/`btnCancelar` chamam `fechar()`. Toggle não existe (aberto pelos cartões).
- Submit: `preventDefault()`; se `enviando` return; limpar erro; se faltar `comunidade.enviarPedidoAtualizacao` → erro indisponível; `enviando = true`; desabilitar `btnEnviar` e texto `'Enviando…'`; chamar `comunidade.enviarPedidoAtualizacao(igrejaAtual, mensagem.value)`; sucesso: restaurar botão, `var igreja = igrejaAtual; fechar(); aoEnviar(igreja);`; erro: restaurar botão, mostrar `erro.mensagens.join(' ')` ou `erro.message` ou `'Não foi possível enviar agora. Tente novamente.'`, manter texto.
- Retornar `{ abrir: abrir, fechar: fechar }`.

- [ ] **Step 4: Verificar sintaxe e IDs**

Run:
```
node --check paginas/paroquias-pedido.js
Select-String -Path paginas/paroquias.html -Pattern 'painel-pedido-paroquia','pedido-mensagem','btn-enviar-pedido','paroquias-pedido.js'
```
Expected: sem erro de sintaxe; padrões encontrados.

---

### Task 6: Integração em `paroquias.js` e verificação final

**Files:**
- Modify: `paginas/paroquias.js`

**Interfaces:**
- Consumes: `Comunidade.podeEditar`, `Comunidade.atualizar` (via Registro), `window.ParoquiasPedido`, `window.ParoquiasRegistro.abrirEdicao`, `auth.auth.getSession`.

- [ ] **Step 1: Integrar sessão, botões e recarga em `paginas/paroquias.js`**

- No topo, após `var Registro = ...`: adicionar `var Pedido = window.ParoquiasPedido || null;` e `var auth = window.catolicWebSupabase || null;`.
- Em `estado`, adicionar `usuarioId: null`.
- Declarar `var instanciaRegistro = null;` e `var instanciaPedido = null;` junto das variáveis de estado do módulo.
- Adicionar helper:
  ```js
  function carregarUsuarioId() {
    if (!auth || !auth.auth || typeof auth.auth.getSession !== 'function') return Promise.resolve(null);
    return auth.auth.getSession().then(function (resultado) {
      var sessao = resultado && resultado.data ? resultado.data.session : null;
      return sessao && sessao.user ? sessao.user.id : null;
    }, function () { return null; });
  }
  ```
- Em `criarCartao(igreja)`, depois do link do site (dentro de `acoes`):
  - se `igreja.community && Comunidade && Comunidade.podeEditar(igreja, estado.usuarioId)`: botão `botaoAcao('fa-pen', 'Editar')`, `data-acao="editar"`, click chama `instanciaRegistro.abrirEdicao(igreja)` se existir;
  - se `!igreja.community && Pedido`: botão `botaoAcao('fa-comment-dots', 'Solicitar atualização')`, `data-acao="solicitar"`, click chama `instanciaPedido.abrir(igreja)` se existir.
- Transformar `aoRegistrar` em:
  - `function recarregarAposSalvar(igreja, editado)` com o corpo atual de `aoRegistrar` (limpa filtros/chips/modo/seleção/caches, centraliza mapa e chama `carregarArea()`); no `.then`, se `igrejaPorId(igreja.id)` existir:
    - `var rotulo = igreja.communityKind === 'chapel' ? 'Capela' : 'Paróquia';`
    - `editado ? rotulo + ' atualizada. As alterações já aparecem para todos os usuários.' : rotulo + ' registrada. Ela já aparece para todos os usuários.'`
  - `function aoRegistrar(igreja) { recarregarAposSalvar(igreja, false); }`
  - `function aoEditar(igreja) { recarregarAposSalvar(igreja, true); }`
  - `function aoEnviarPedido() { definirStatus('Pedido de atualização enviado ao desenvolvedor.'); }`
- Na inicialização dos painéis, substituir o bloco `Registro.iniciar({...})` por:
  ```js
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
  ```
- No fim, trocar o bloco de carga inicial por:
  ```js
  var cargaComunidade = Comunidade
    ? Comunidade.carregar().catch(function () { return []; })
    : Promise.resolve([]);
  Promise.all([cargaComunidade, carregarUsuarioId()]).then(function (resultado) {
    estado.usuarioId = resultado[1] || null;
    atualizarChips();
    carregarArea();
  });
  ```

- [ ] **Step 2: Verificação final automática**

Run:
```
node --test scripts/paroquias-core.test.js scripts/paroquias-dados.test.js scripts/paroquias-comunidade.test.js
node --check paginas/paroquias-comunidade.js
node --check paginas/paroquias-registro.js
node --check paginas/paroquias-pedido.js
node --check paginas/paroquias.js
Select-String -Path supabase/migrations/20261229150000_community_church_edits_and_requests.sql -Pattern 'community_churches_update_own','with check \(\(select auth.uid\(\)\) = created_by\)','before insert or update','community_church_update_requests','revoke all on table public.community_church_update_requests','insert to authenticated'
```
Expected: todos os testes passam; nenhum erro de sintaxe; padrões da migração presentes.

- [ ] **Step 3: Checklist manual no navegador (após o dono aplicar a migração)**

1. Usuário A cria uma paróquia; A vê "Editar" no cartão; usuário B (outra conta) não vê "Editar" nem "Solicitar atualização" nessa paróquia.
2. A abre "Editar": campos, localização e horários vêm preenchidos; altera nome, horários e ponto no mapa; salvar fecha o painel, centraliza o mapa, mostra "atualizada" e persiste após recarregar; visitante anônimo vê os dados novos.
3. B tenta `update` direto via API no registro de A → RLS bloqueia; A tenta `update` mudando `created_by` → RLS bloqueia.
4. A abre "Editar" e cancela/fecha → nada muda; reabrir em modo criação mostra formulário limpo, título "Registrar paróquia ou capela" e botão "Registrar".
5. Paróquia do Ember/fallback mostra "Solicitar atualização"; deslogado vê aviso de login; logado envia mensagem → nova linha em `community_church_update_requests` com `requested_by`, snapshot e mensagem; status global confirma o envio.
6. Outro usuário logado não consegue `select` na tabela de pedidos nem `insert` com `requested_by` de terceiro.
7. Sem a migração aplicada, `paroquias.html` continua carregando Ember/fallback e os painéis mostram erros amigáveis.
8. Sessão expirada com painel aberto: editar e enviar pedido mostram as mensagens de sessão e preservam os campos.
9. Registro com `note`/`locationNote` por horário (inserido via API) e `BYDAY` atípico: abrir "Editar", salvar sem alterar horários e conferir que notas e combinação de dias continuam iguais.
10. Conferir tema claro/escuro e largura de celular (~360 px) nos dois painéis.
