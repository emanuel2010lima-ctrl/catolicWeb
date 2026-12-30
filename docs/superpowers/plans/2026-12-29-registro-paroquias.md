# Registro de Paróquias e Capelas pela Comunidade — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Permitir que usuários logados cadastrem paróquias/capelas em `paginas/paroquias.html` e que os registros apareçam no mapa e na lista para todos os usuários.

**Architecture:** Nova tabela `community_churches` no Supabase com leitura pública e insert só para autenticados (RLS + trigger de validação). Módulo UMD `paroquias-comunidade.js` concentra validação, mapeamento para o formato do Ember, composição com os resultados do Ember e chamadas ao Supabase. Módulo de DOM `paroquias-registro.js` cuida do painel/formulário; `paroquias.js` mescla os registros e reage ao salvamento.

**Tech Stack:** HTML/CSS/JS vanilla (sem build), Bootstrap 5 + Font Awesome já presentes, Leaflet 1.9.4, `@supabase/supabase-js@2` via CDN, testes com `node:test` (Node v24).

**Spec:** `docs/superpowers/specs/2026-12-29-registro-paroquias-design.md`

## Global Constraints

- Site estático, sem `package.json`, sem dependências novas.
- Scripts novos em pt-BR, no padrão existente (`paroquias-dados.js` usa UMD com `module.exports` para testes; `paroquias-core.js` idem).
- Efeito de navegador só via `window`/DOM; export `ParoquiasComunidade` em `window` no navegador e `module.exports` no Node.
- Tabela: `public.community_churches`; migração `supabase/migrations/20261229140000_community_churches.sql`. Não é possível aplicá-la daqui; o dono aplica no SQL Editor do Supabase.
- Leitura pública (anon + authenticated); insert apenas `authenticated` com `created_by = auth.uid()`; sem update/delete.
- Usar variáveis CSS existentes (`--surface`, `--surface-2`, `--accent`, `--on-accent`, `--border`, `--fg`, `--fg-muted`, `--input-bg`, `--input-border`, `--shadow`).
- Não criar commits (o dono não pediu); mudanças ficam no working tree.
- Textos de UI em pt-BR com acentuação correta.

## Review Focus

1. Página com Supabase/tabela ausente ou CDN do Supabase bloqueado: continua mostrando Ember/fallback, botão de registro mostra aviso de indisponível, nada quebra. (testes: Task 3 `carregar` sem client/falha; verificação: Tasks 5, 6, 7)
2. Sessão expirada entre abrir o painel e clicar em Registrar: mensagem "Sua sessão expirou. Entre novamente para registrar." e formulário preservado. (testes: Task 3 `mensagemErroSupabase`; manual: Task 7)
3. Registro salvo fora da área visível, em modo "Perto de mim" ou com chip/filtro incompatível ativo: após salvar, registro visível no mapa e na lista. (Task 6; manual: Task 7)
4. `services` gravado direto via API com `rrule` caro (`FREQ=SECONDLY`), `kind` desconhecido ou strings gigantes: não trava a página de ninguém. (trigger: Task 1; sanitização: Task 3)
5. Endereço não encontrado ou Nominatim fora do ar: usuário ainda escolhe no mapa; sem coordenadas válidas o envio é bloqueado com "Escolha a localização no mapa ou localize pelo endereço." (testes: Tasks 2 e 3; manual: Task 7)

---

### Task 1: Migração SQL da tabela `community_churches`

**Files:**
- Create: `supabase/migrations/20261229140000_community_churches.sql`

**Interfaces:**
- Produces: tabela `public.community_churches` com colunas `id, created_by, kind, name, address, city, region, lat, lng, phone, url, services, notes, created_at`; trigger `community_churches_validar_services` (`before insert`).

- [ ] **Step 1: Criar a migração**

Conteúdo completo:

```sql
create table if not exists public.community_churches (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null default 'parish' check (kind in ('parish', 'chapel')),
  name text not null check (char_length(name) between 2 and 160),
  address text check (address is null or char_length(address) <= 200),
  city text not null check (char_length(city) between 2 and 100),
  region text not null check (region in (
    'AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA',
    'PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO'
  )),
  lat double precision not null check (lat between -35 and 6),
  lng double precision not null check (lng between -74 and -34),
  phone text check (phone is null or char_length(phone) <= 30),
  url text check (url is null or url ~* '^https?://'),
  services jsonb not null default '[]'::jsonb
    check (jsonb_typeof(services) = 'array' and jsonb_array_length(services) <= 30),
  notes text check (notes is null or char_length(notes) <= 1000),
  created_at timestamptz not null default now()
);

create or replace function public.community_churches_validar_services()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  item jsonb;
begin
  if new.services is null or jsonb_typeof(new.services) <> 'array' or jsonb_array_length(new.services) > 30 then
    raise exception 'services inválido' using errcode = '23514';
  end if;
  for item in select value from jsonb_array_elements(new.services) loop
    if jsonb_typeof(item) <> 'object'
      or coalesce(item->>'kind', '') not in ('mass', 'confession', 'adoration')
      or coalesce(item->>'startTime', '') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
      or coalesce(item->>'rrule', '') !~ '^FREQ=WEEKLY;BYDAY=(SU|MO|TU|WE|TH|FR|SA)(,(SU|MO|TU|WE|TH|FR|SA)){0,6}$'
      or char_length(coalesce(item->>'note', '')) > 200
      or char_length(coalesce(item->>'locationNote', '')) > 200
    then
      raise exception 'Horário inválido no registro.' using errcode = '23514';
    end if;
  end loop;
  return new;
end;
$$;

drop trigger if exists community_churches_validar_services on public.community_churches;
create trigger community_churches_validar_services
  before insert on public.community_churches
  for each row execute function public.community_churches_validar_services();

grant select on table public.community_churches to anon, authenticated;
grant insert on table public.community_churches to authenticated;

alter table public.community_churches enable row level security;

drop policy if exists community_churches_select_public on public.community_churches;
create policy community_churches_select_public
  on public.community_churches for select to anon, authenticated
  using (true);

drop policy if exists community_churches_insert_own on public.community_churches;
create policy community_churches_insert_own
  on public.community_churches for insert to authenticated
  with check ((select auth.uid()) = created_by);
```

- [ ] **Step 2: Conferir o arquivo**

Run: `Select-String -Path supabase/migrations/20261229140000_community_churches.sql -Pattern 'enable row level security','select_public','insert_own','before insert','23514'`
Expected: todas as linhas aparecem.

- [ ] **Step 3: Avisar o dono (não é possível aplicar daqui)**

Registrar na entrega final que a migração precisa ser colada no SQL Editor do projeto Supabase `jeabmxjrjqxoewmcxcgl`. Não commitar.

---

### Task 2: Geocodificação de endereço em `paroquias-dados.js`

**Files:**
- Modify: `paginas/paroquias-dados.js`
- Test: `scripts/paroquias-dados.test.js`

**Interfaces:**
- Produces: `ParoquiasDados.geocodificarEndereco(consulta: string) -> Promise<{ lat: number, lng: number, nome: string } | null>`; consulta vazia/whitespace resolve `null` sem fetch.

- [ ] **Step 1: Escrever os testes que falham**

Acrescentar ao final de `scripts/paroquias-dados.test.js` (seguindo o helper `respostaFake` e `criarStorage` já existentes; configurar storage novo e `agora` fixo antes de cada caso):

```js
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
```

- [ ] **Step 2: Rodar os testes e ver falhar**

Run: `node --test scripts/paroquias-dados.test.js`
Expected: FAIL com `Dados.geocodificarEndereco is not a function`.

- [ ] **Step 3: Implementar `geocodificarEndereco` em `paginas/paroquias-dados.js`**

Reusar `montarQuery`, `requisitarComCache`, `NOMINATIM_BASE`. Comportamento:

- `limpo = String(texto || '').trim()`; se vazio → `Promise.resolve(null)`.
- URL: `NOMINATIM_BASE + '/search?' + montarQuery({ format: 'jsonv2', countrycodes: 'br', limit: 1, q: limpo })`.
- Chave de cache: `'endereco:' + limpo.toLowerCase()`; opções `{ headers: { Accept: 'application/json' } }`.
- Resposta: se for array e o primeiro item tiver `lat`/`lon` finitos → `{ lat: parseFloat(item.lat), lng: parseFloat(item.lon), nome: item.display_name || limpo }`; caso contrário `null`.
- Exportar `geocodificarEndereco` no objeto de retorno do módulo.

- [ ] **Step 4: Rodar os testes e ver passar**

Run: `node --test scripts/paroquias-core.test.js scripts/paroquias-dados.test.js`
Expected: todos os testes passam.

---

### Task 3: Módulo `paginas/paroquias-comunidade.js`

**Files:**
- Create: `paginas/paroquias-comunidade.js`
- Test: `scripts/paroquias-comunidade.test.js`

**Interfaces:**
- Consumes: `ParoquiasCore` (via `require('./paroquias-core.js')` no Node ou `root.ParoquiasCore` no navegador) para `distanciaKm`.
- Produces (exportados no módulo):
  - `configurar({ client })` — guarda o cliente Supabase (pode ser `null`).
  - `UF_VALIDAS` — array das 27 UFs.
  - `sanitizarServicos(services) -> [{ kind, startTime, rrule }]`
  - `mapearRegistro(row) -> igreja | null`
  - `validarFormulario(dados) -> string[]`
  - `montarServicos(horarios) -> [{ kind, startTime, rrule }]`
  - `mensagemErroSupabase(erro) -> string`
  - `comporIgrejas(igrejasEmber, comunidades, filtro) -> igreja[]`
  - `carregar() -> Promise<igreja[]>`
  - `listar() -> igreja[]`
  - `salvar(dados) -> Promise<igreja>` (rejeita `Error` com `mensagens: string[]` quando validação falha).

Formato de `dados` (formulário):
`{ kind, name, address, city, region, phone, url, notes, lat, lng, horarios: [{ kind, dias, hora }] }`, onde `dias` ∈ `todos|seg-sex|seg-sab|SU|MO|TU|WE|TH|FR|SA`, `horarios[].kind` ∈ `mass|confession|adoration`.

Mapa de dias → BYDAY em `montarServicos`: `todos`=`MO,TU,WE,TH,FR,SA,SU`, `seg-sex`=`MO,TU,WE,TH,FR`, `seg-sab`=`MO,TU,WE,TH,FR,SA`, demais o próprio código (`SU`,`MO`,`TU`,`WE`,`TH`,`FR`,`SA`). `rrule` resultante: `'FREQ=WEEKLY;BYDAY=' + byday`.

- [ ] **Step 1: Escrever os testes que falham**

Criar `scripts/paroquias-comunidade.test.js` com `node:test` + `node:assert/strict`, `require('../paginas/paroquias-comunidade.js')`. Casos e asserções:

```js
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
    { kind: 'mass', startTime: '08:00', rrule: 'FREQ=SECONDLY' }
  ],
  notes: 'Capela nova',
  created_at: '2026-12-29T15:00:00Z'
};

const DADOS_VALIDOS = {
  kind: 'parish', name: 'Paróquia Nova', address: '', city: 'São José do Rio Preto',
  region: 'SP', phone: '', url: '', notes: '', lat: -20.81, lng: -49.37, horarios: []
};
```

1. `mapearRegistro` de `LINHA`: `id === 'comunidade-' + LINHA.id`, `name`, `city`, `region`, `lat`/`lng` numéricos, `timezone === 'America/Sao_Paulo'`, `phoneE164 === '19 3232-0000'`, `url`, `texts` deepEqual `[{ kind: 'outros', rawText: 'Capela nova' }]`, `hasStructuredSchedule === true`, `verifiedSource === 'community'`, `community === true`, `communityKind === 'chapel'`, `lastVerifiedAt === '2026-12-29T15:00:00Z'`; `services` contém só o primeiro item válido (descarta hora inválida, kind desconhecido e `FREQ=SECONDLY`). Linha sem `id`/`name`/`lat` finito → `null`; linha sem `notes` → `texts` vazio e `hasStructuredSchedule === false` quando `services` vazio.
2. `validarFormulario(DADOS_VALIDOS)` → `[]`; `validarFormulario` com `{}` retorna as mensagens exatas: `'Escolha paróquia ou capela.'`, `'Informe o nome (2 a 160 caracteres).'`, `'Informe a cidade (2 a 100 caracteres).'`, `'Escolha uma UF válida.'`, `'Escolha a localização no mapa ou localize pelo endereço.'`; com `url: 'ftp://x'` → mensagem de URL; com `horarios: [{ kind: 'mass', dias: 'XX', hora: '25:00' }]` → `'Horário 1 inválido.'`; 31 horários → `'Adicione no máximo 30 horários.'`.
3. `montarServicos([{ kind: 'mass', dias: 'todos', hora: '18:00' }, { kind: 'confession', dias: 'seg-sex', hora: '09:00' }, { kind: 'adoration', dias: 'seg-sab', hora: '15:00' }, { kind: 'mass', dias: 'SU', hora: '10:00' }])` → rrules `FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR,SA,SU`, `...;BYDAY=MO,TU,WE,TH,FR`, `...;BYDAY=MO,TU,WE,TH,FR,SA`, `...;BYDAY=SU` com os `startTime` correspondentes.
4. `comporIgrejas([{ id: 'ember-1' }], comunidades, { limites: { oeste: -50, sul: -21, leste: -49, norte: -20 } })` inclui comunidade dentro e exclui fora; `comporIgrejas([{ id: 'ember-1' }], comunidades, { usuario: { lat, lng }, raioKm: 25 })` inclui só dentro do raio e a cópia incluída tem `distanceKm` numérico; sem `filtro` retorna só as do Ember; ids existentes no Ember não são duplicados.
5. `salvar(DADOS_VALIDOS)` com cliente falso: `insert` recebe payload `{ kind, name, address: null, city, region, lat, lng, phone: null, url: null, notes: null, services: [] }`, o retorno é a igreja mapeada e `listar()` passa a contê-la; `salvar({})` rejeita sem chamar `insert` e o erro tem `mensagens` array.
6. `carregar()` sem cliente → `[]`; com cliente cujo `select...limit` resolve `{ data: null, error: { message: 'relation "public.community_churches" does not exist' } }` → `[]` e `listar()` continua `[]`; com cliente retornando `{ data: [LINHA], error: null }` → lista mapeada. Cliente falso segue o encadeamento: `from(tabela).select('*').order('created_at', { ascending: false }).limit(1000)` e `from(tabela).insert(payload).select().single()`.
7. `mensagemErroSupabase({ status: 401 })` → `'Sua sessão expirou. Entre novamente para registrar.'`; `{ code: '23514' }` → `'Confira os dados informados e tente novamente.'`; `{ name: 'TypeError', message: 'Failed to fetch' }` → `'Não foi possível salvar agora. Verifique sua conexão e tente novamente.'`; `{}` → `'Não foi possível salvar agora. Tente novamente.'`.

- [ ] **Step 2: Rodar os testes e ver falhar**

Run: `node --test scripts/paroquias-comunidade.test.js`
Expected: FAIL (`Cannot find module '../paginas/paroquias-comunidade.js'`).

- [ ] **Step 3: Implementar `paginas/paroquias-comunidade.js`**

UMD: `module.exports = factory(require('./paroquias-core.js'), null)` no Node; no navegador `root.ParoquiasComunidade = factory(root.ParoquiasCore, root.catolicWebSupabase || null)`. Esqueleto das constantes:

- `TIPOS_LOCAIS = ['parish', 'chapel']`; `TIPOS_SERVICO = ['mass', 'confession', 'adoration']`;
- `DIAS_BYDAY = { todos: 'MO,TU,WE,TH,FR,SA,SU', 'seg-sex': 'MO,TU,WE,TH,FR', 'seg-sab': 'MO,TU,WE,TH,FR,SA', SU: 'SU', MO: 'MO', TU: 'TU', WE: 'WE', TH: 'TH', FR: 'FR', SA: 'SA' }`;
- `UF_VALIDAS = ['AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO']`;
- `HORA_RE = /^([01][0-9]|2[0-3]):[0-5][0-9]$/`; `RRULE_RE = /^FREQ=WEEKLY;BYDAY=(SU|MO|TU|WE|TH|FR|SA)(,(SU|MO|TU|WE|TH|FR|SA)){0,6}$/`;
- `BOUNDS_BR = { latMin: -35, latMax: 6, lngMin: -74, lngMax: -34 }`.

Comportamento:

- `sanitizarServicos`: se não for array → `[]`; mantém objetos com `kind` em `TIPOS_SERVICO`, `startTime` casando `HORA_RE`, `rrule` casando `RRULE_RE`, `note`/`locationNote` strings ≤ 200 (opcionais); devolve só `{ kind, startTime, rrule }` (+ `note`/`locationNote` se presentes e válidos); máximo 30 itens.
- `mapearRegistro(row)`: `null` se `!row || !row.id || !row.name || !row.city || !isFinite(Number(row.lat)) || !isFinite(Number(row.lng))`; campos conforme a Task e o teste; `hasStructuredSchedule = services.length > 0`; `texts` só com `rawText` quando `row.notes`; `communityKind = row.kind === 'chapel' ? 'chapel' : 'parish'`; `address: row.address || ''`; `phoneE164: row.phone || null`; `url: row.url || null`.
- `validarFormulario(dados)`: `dados = dados || {}`; mensagens exatas, coletadas nesta ordem: kind (`'Escolha paróquia ou capela.'`), name trim 2–160 (`'Informe o nome (2 a 160 caracteres).'`), address trim ≤ 200 (`'O endereço deve ter até 200 caracteres.'`), city trim 2–100 (`'Informe a cidade (2 a 100 caracteres).'`), region em `UF_VALIDAS` (`'Escolha uma UF válida.'`), coordenadas numéricas finitas dentro de `BOUNDS_BR` (`'Escolha a localização no mapa ou localize pelo endereço.'`), phone trim ≤ 30 (`'O telefone deve ter até 30 caracteres.'`), url vazia ou `/^https?:\/\/\S+$/i` no valor trimado (`'Informe um site começando com http:// ou https://.'`), notes trim ≤ 1000 (`'As observações devem ter até 1000 caracteres.'`), horários: array com ≤ 30 linhas (`'Adicione no máximo 30 horários.'`) e cada linha com kind/dias/hora válidos (senão `'Horário ' + (i + 1) + ' inválido.'`; linha com `hora` vazia e demais campos válidos também é inválida).
- `salvar(dados)`: se `!cliente` → rejeita `Error('Cadastro indisponível neste momento.')`; valida; se erros → rejeita `Error(erros.join(' '))` com `erro.mensagens = erros`; monta payload com strings trimadas e vazias virando `null`, `services: montarServicos(dados.horarios)`; `await cliente.from('community_churches').insert(payload).select().single()`; se `error` → rejeita `Error(mensagemErroSupabase(error))`; mapeia `data`; se `null` → rejeita `Error('Não foi possível salvar agora. Tente novamente.')`; coloca no início de `cache` e retorna.
- `carregar()`: se `!cliente` → `Promise.resolve([])`; `await cliente.from('community_churches').select('*').order('created_at', { ascending: false }).limit(1000)`; se erro → `console.warn('Não foi possível carregar as paróquias da comunidade.', error)` e devolve o cache atual (inicialmente `[]`); senão `cache = data.map(mapearRegistro).filter(Boolean)` e devolve `cache.slice()`.
- `listar()`: devolve `cache.slice()`.
- `comporIgrejas(igrejasEmber, comunidades, filtro)`: base = cópia rasa do array Ember; se `!filtro` → base; ids já presentes = Set dos ids da base; para cada comunidade: em `filtro.limites` mantém se `lng` entre `oeste..leste` e `lat` entre `sul..norte`; em `filtro.usuario` calcula `ParoquiasCore.distanciaKm(usuario.lat, usuario.lng, igreja.lat, igreja.lng)` e mantém se `<= filtro.raioKm`, anexando cópia com `distanceKm`; ignora ids repetidos; anexa.
- `mensagemErroSupabase`: regras e textos exatos do teste (status 401, code `PGRST301` ou `/jwt|session/i` em `erro.message` → sessão expirada; `code === '23514'` → confira os dados; `name === 'TypeError'` ou `/fetch|network/i` → conexão; senão genérica).
- `configurar(opcoes)`: `cliente = (opcoes && opcoes.client) || null`.

- [ ] **Step 4: Rodar os testes e ver passar**

Run: `node --test scripts/paroquias-core.test.js scripts/paroquias-dados.test.js scripts/paroquias-comunidade.test.js`
Expected: todos passam.

---

### Task 4: Botão, painel e estilos em `paroquias.html` / `paroquias.css`

**Files:**
- Modify: `paginas/paroquias.html`
- Modify: `paginas/paroquias.css`

**Interfaces:**
- Produces (IDs no HTML): `btn-registrar-paroquia`, `painel-registro-paroquia`, `btn-fechar-registro`, `registro-login-aviso`, `registro-indisponivel`, `form-registro-paroquia`, `registro-tipo`, `registro-nome`, `registro-endereco`, `registro-cidade`, `registro-uf`, `registro-lat`, `registro-lng`, `registro-localizacao-status`, `btn-localizar-endereco`, `btn-escolher-mapa`, `registro-telefone`, `registro-site`, `registro-observacoes`, `registro-horarios`, `btn-adicionar-horario`, `btn-salvar-registro`, `btn-cancelar-registro`, `registro-erro`, `registro-status`.

- [ ] **Step 1: Adicionar o botão e o painel em `paginas/paroquias.html`**

Dentro de `<form id="form-busca-cidade">`, depois do botão `#btn-perto-de-mim`:

```html
<button type="button" class="paroquias-btn-secundario" id="btn-registrar-paroquia" aria-expanded="false" aria-controls="painel-registro-paroquia">
    <i class="fa-solid fa-plus" aria-hidden="true"></i> Registrar paróquia/capela
</button>
```

Depois do `</section>` de `.paroquias-topo` e antes de `<div class="paroquias-layout">`:

```html
<section id="painel-registro-paroquia" class="paroquias-registro" aria-labelledby="titulo-registro-paroquia" hidden>
    <div class="paroquias-registro-topo">
        <h2 id="titulo-registro-paroquia" class="h4">Registrar paróquia ou capela</h2>
        <button type="button" id="btn-fechar-registro" class="paroquias-registro-fechar" aria-label="Fechar formulário">
            <i class="fa-solid fa-xmark" aria-hidden="true"></i>
        </button>
    </div>
    <p id="registro-login-aviso" class="paroquias-registro-aviso" hidden>
        Entre na sua conta para registrar uma paróquia ou capela. <a href="perfil.html">Entrar</a>
    </p>
    <p id="registro-indisponivel" class="paroquias-registro-aviso" hidden>
        Cadastro indisponível neste momento. Tente novamente mais tarde.
    </p>
    <form id="form-registro-paroquia" class="paroquias-registro-form" novalidate hidden>
        <label class="paroquias-registro-campo" for="registro-tipo">
            <span>Tipo *</span>
            <select id="registro-tipo" required>
                <option value="parish">Paróquia</option>
                <option value="chapel">Capela</option>
            </select>
        </label>
        <label class="paroquias-registro-campo" for="registro-nome">
            <span>Nome *</span>
            <input id="registro-nome" type="text" maxlength="160" required autocomplete="off" placeholder="Ex.: Paróquia São Paulo Apóstolo" />
        </label>
        <label class="paroquias-registro-campo" for="registro-endereco">
            <span>Endereço</span>
            <input id="registro-endereco" type="text" maxlength="200" autocomplete="off" placeholder="Rua, número e bairro" />
        </label>
        <label class="paroquias-registro-campo" for="registro-telefone">
            <span>Telefone</span>
            <input id="registro-telefone" type="tel" maxlength="30" autocomplete="off" placeholder="(00) 0000-0000" />
        </label>
        <label class="paroquias-registro-campo" for="registro-cidade">
            <span>Cidade *</span>
            <input id="registro-cidade" type="text" maxlength="100" required autocomplete="off" />
        </label>
        <label class="paroquias-registro-campo" for="registro-uf">
            <span>UF *</span>
            <select id="registro-uf" required>
                <option value="">Selecione</option>
                <!-- uma option por UF, value="AC" ... value="TO", texto a sigla -->
            </select>
        </label>
        <label class="paroquias-registro-campo" for="registro-site">
            <span>Site</span>
            <input id="registro-site" type="url" maxlength="200" autocomplete="off" placeholder="https://" />
        </label>
        <div class="paroquias-registro-campo paroquias-registro-localizacao">
            <span>Localização *</span>
            <input id="registro-lat" type="hidden" />
            <input id="registro-lng" type="hidden" />
            <div class="paroquias-registro-localizacao-acoes">
                <button type="button" class="paroquias-acao" id="btn-localizar-endereco">
                    <i class="fa-solid fa-location-dot" aria-hidden="true"></i><span>Localizar pelo endereço</span>
                </button>
                <button type="button" class="paroquias-acao" id="btn-escolher-mapa" aria-pressed="false">
                    <i class="fa-solid fa-map-pin" aria-hidden="true"></i><span>Escolher no mapa</span>
                </button>
            </div>
            <p id="registro-localizacao-status" class="paroquias-registro-dica" role="status" aria-live="polite">
                Preencha o endereço e clique em "Localizar pelo endereço" ou marque o ponto no mapa.
            </p>
        </div>
        <div class="paroquias-registro-campo paroquias-registro-horarios-campo">
            <span>Horários (opcional)</span>
            <div id="registro-horarios" class="paroquias-horarios"></div>
            <button type="button" class="paroquias-acao" id="btn-adicionar-horario">
                <i class="fa-solid fa-plus" aria-hidden="true"></i><span>Adicionar horário</span>
            </button>
        </div>
        <label class="paroquias-registro-campo paroquias-registro-observacoes" for="registro-observacoes">
            <span>Observações</span>
            <textarea id="registro-observacoes" maxlength="1000" rows="3" placeholder="Informações extras, ex.: horários em feriados"></textarea>
        </label>
        <p id="registro-erro" class="paroquias-registro-erro" role="alert" hidden></p>
        <p id="registro-status" class="paroquias-registro-status" role="status" aria-live="polite"></p>
        <div class="paroquias-registro-acoes">
            <button type="submit" class="paroquias-btn-primario" id="btn-salvar-registro">Registrar</button>
            <button type="button" class="paroquias-btn-secundario" id="btn-cancelar-registro">Cancelar</button>
        </div>
    </form>
</section>
```

As options de `#registro-uf` são as 27 UFs em ordem alfabética: AC, AL, AP, AM, BA, CE, DF, ES, GO, MA, MT, MS, MG, PA, PB, PR, PE, PI, RJ, RN, RS, RO, RR, SC, SP, SE, TO.

Trocar os scripts no fim do `<body>` para esta ordem (antes de `paroquias.js`):

```html
<script src="paroquias-core.js"></script>
<script src="paroquias-dados.js"></script>
<script src="paroquias-comunidade.js"></script>
<script src="paroquias-registro.js"></script>
<script src="paroquias.js"></script>
```

- [ ] **Step 2: Estilos em `paginas/paroquias.css`**

Adicionar, usando as variáveis do tema:

- `.paroquias-registro`: cartão com `background: var(--surface)`, `border: 1px solid var(--border)`, cantos arredondados (16px), padding ~1.25rem, margem inferior 1.25rem; `[hidden] { display: none; }`.
- `.paroquias-registro-topo`: flex, `justify-content: space-between`, `align-items: center`.
- `.paroquias-registro-fechar`: botão sem fundo, cor `var(--fg-muted)`, alvo ≥ 42px, foco visível.
- `.paroquias-registro-aviso`: cor `var(--fg-muted)`; link na cor `var(--accent)`.
- `.paroquias-registro-form`: grid de 2 colunas (`grid-template-columns: repeat(2, minmax(0, 1fr))`), gap ~.85rem; em `@media (max-width: 767px)` vira 1 coluna.
- `.paroquias-registro-campo`: flex em coluna, gap .3rem, `font-size: .9rem`; inputs/selects/textarea com fundo `var(--input-bg)`, borda `var(--input-border)`, texto `var(--fg)`, borda arredondada, padding .55rem .75rem, `min-height: 42px`; foco visível com contorno `var(--accent)`.
- `.paroquias-registro-horarios-campo`, `.paroquias-registro-observacoes`, `.paroquias-registro-acoes`, `.paroquias-registro-erro`, `.paroquias-registro-status`: ocupam as 2 colunas (`grid-column: 1 / -1`).
- `.paroquias-horario-linha`: grid `minmax(0,1.2fr) minmax(0,1.2fr) minmax(0,.8fr) auto`, gap .5rem, `align-items: end`; 1 coluna no celular.
- `.paroquias-registro-localizacao-acoes`: flex com wrap e gap .5rem.
- `.paroquias-registro-dica`: cor `var(--fg-muted)`, `font-size: .85rem`.
- `.paroquias-registro-erro`: cor de erro (`#ff6b6b` em tema escuro / `var(--accent)` não; usar `color-mix(in srgb, #dc3545 80%, var(--fg))`), `font-weight: 600`.
- `.paroquias-registro-acoes`: flex, gap .6rem, botões com `min-height: 42px`.
- `.paroquias-mapa-escolhendo`: `cursor: crosshair`.
- `.paroquias-card-selo-comunidade`: `display: inline-flex; align-items: center; gap: .35rem; font-size: .78rem; font-weight: 700; color: var(--accent);` (linha de meta no cartão).
- `.paroquias-popup-comunidade`: mesmo texto/selo em bloco dentro do popup, `font-size: .78rem; font-weight: 700; color: var(--accent);`.
- `.paroquias-marcador-escolha`: usado pelo `L.divIcon` do ponto escolhido (pino circular `var(--accent)` com borda clara).

- [ ] **Step 3: Verificar IDs e sintaxe**

Run: `node --check paginas/paroquias-comunidade.js` somente depois da Task 3; para o HTML, conferir com:
`Select-String -Path paginas/paroquias.html -Pattern 'btn-registrar-paroquia','painel-registro-paroquia','registro-horarios','btn-salvar-registro'`
Expected: cada ID aparece no HTML.

---

### Task 5: Módulo de comportamento do painel `paginas/paroquias-registro.js`

**Files:**
- Create: `paginas/paroquias-registro.js`

**Interfaces:**
- Consumes: `ParoquiasComunidade` (via `opcoes.comunidade`), `ParoquiasDados` (via `opcoes.dados`, precisa de `geocodificarEndereco`), mapa Leaflet (via `opcoes.mapa`), cliente Supabase (via `opcoes.auth`), callback `opcoes.aoSalvar(igreja)`.
- Produces: `window.ParoquiasRegistro = { iniciar: function (opcoes) { ... } }`; `iniciar` devolve `{ abrir, fechar }` ou `null` se faltarem IDs do painel.

- [ ] **Step 1: Implementar `paginas/paroquias-registro.js`**

IIFE atribuindo `root.ParoquiasRegistro`. Comportamento fixo:

- IDs lidos conforme Task 4. Se `painel`, `form`, `botao` ou `btnFechar` não existirem → retorna `null`.
- `abrir()`: mostra painel, `aria-expanded="true"`, limpa `#registro-erro`, fecha `sugestoes-cidade` não é responsabilidade daqui. Verifica disponibilidade: se `!opcoes.auth || !opcoes.auth.auth || !opcoes.comunidade || !opcoes.dados || !opcoes.mapa` → mostra `#registro-indisponivel`, esconde form e aviso de login. Senão chama `auth.auth.getSession()`; se erro ou `!data.session` → mostra `#registro-login-aviso`, esconde form; se há sessão → esconde aviso, mostra form e foca `#registro-nome` com `focus({ preventScroll: true })` (fallback `focus()`).
- `fechar()`: esconde painel, `aria-expanded="false"`, sai do modo de escolha no mapa, limpa erro e foca `#btn-registrar-paroquia`.
- Toggle pelo botão `#btn-registrar-paroquia`; fechar pelo `#btn-fechar-registro`; `#btn-cancelar-registro` limpa formulário (reset, esvazia `registro-horarios`, limpa lat/lng/status, remove marcador temporário) e chama `fechar()`.
- Linhas de horário (`criarLinhaHorario()`): div `.paroquias-horario-linha` com três `<label>` + selects/input e botão remover `aria-label="Remover horário"`.
  - `select[data-campo="kind"]`: opções `mass` Missa, `confession` Confissão, `adoration` Adoração (padrão `mass`).
  - `select[data-campo="dias"]`: opções `todos` Todos os dias, `seg-sex` Segunda a sexta, `seg-sab` Segunda a sábado, `SU` Domingo, `MO` Segunda, `TU` Terça, `WE` Quarta, `TH` Quinta, `FR` Sexta, `SA` Sábado (padrão `todos`).
  - `input[type="time"][data-campo="hora"]`.
  - `coletarHorarios()`: para cada `.paroquias-horario-linha` devolve `{ kind, dias, hora }` dos campos.
  - `#btn-adicionar-horario` adiciona linha (máximo 30; ao chegar em 30, desabilita o botão); remover apaga a linha e reabilita o botão.
- Localização:
  - Estado local `lat`, `lng` sincronizado com `#registro-lat`/`#registro-lng` (inputs hidden); `#registro-localizacao-status` exibe mensagens.
  - `#btn-localizar-endereco`: se faltar endereço ou cidade → status `"Informe endereço e cidade para localizar."`; senão desabilita o botão, status `"Localizando endereço…"`, chama `dados.geocodificarEndereco([endereco, cidade, uf].filter(Boolean).join(', '))`; sucesso: grava lat/lng, status `"Localização definida pelo endereço. Ajuste no mapa se precisar."`; `null`: status `"Endereço não encontrado. Ajuste o endereço ou escolha o ponto no mapa."`; erro: status `"Não foi possível localizar o endereço agora. Escolha o ponto no mapa."`; sempre reabilita o botão ao final.
  - `#btn-escolher-mapa`: alterna modo de escolha; ao entrar: `aria-pressed="true"`, adiciona classe `paroquias-mapa-escolhendo` no contêiner do mapa, status `"Clique no mapa para marcar o local."`, registra handler `mapa.on('click', aoClicarMapa)`; `Esc` (keydown no document enquanto ativo) ou clicar de novo no botão sai sem alterar. `aoClicarMapa(evento)`: grava `evento.latlng.lat/lng`, atualiza inputs/estado, status `"Localização marcada no mapa."`, desenha `L.circleMarker([lat, lng], { radius: 8, color: getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#efc200', weight: 2, fillOpacity: .9 }).addTo(camadaEscolha)`, sai do modo. `camadaEscolha = L.layerGroup().addTo(mapa)` criada no `iniciar`; limpar a camada ao cancelar/fechar/reabrir localização.
  - Ao fechar/cancelar, garante `mapa.off('click', aoClicarMapa)`, remove classe e `aria-pressed="false"`.
- Submit (`#form-registro-paroquia`):
  - `preventDefault()`; esconde `#registro-erro`; monta `dados` (valores trimados de cada campo, `lat`/`lng` como Number ou `null` quando vazios, `horarios: coletarHorarios()`).
  - Desabilita `#btn-salvar-registro`, troca texto para `"Registrando…"`.
  - `comunidade.salvar(dados).then(...)`: em sucesso, limpa formulário/estado (reset, esvazia horários, limpa lat/lng/status, sai do modo mapa), fecha painel, restaura botão e chama `aoSalvar(igreja)`. Em erro: `#registro-erro` com `erro.mensagens && erro.mensagens.length ? erro.mensagens.join(' ') : (erro && erro.message) || 'Não foi possível salvar agora. Tente novamente.'`; mostra (`hidden = false`); restaura botão.
  - Enter em campos de texto não deve submeter sem validação; `novalidate` já evita validação nativa; sem tratativa extra.
- `iniciar` liga os eventos uma vez e retorna `{ abrir, fechar }`. `#btn-registrar-paroquia` só alterna abrir/fechar.

- [ ] **Step 2: Verificar sintaxe**

Run: `node --check paginas/paroquias-registro.js`
Expected: sem saída (sucesso).

---

### Task 6: Integração em `paginas/paroquias.js`

**Files:**
- Modify: `paginas/paroquias.js`

**Interfaces:**
- Consumes: `window.ParoquiasComunidade` (opcional), `window.ParoquiasRegistro` (opcional); `ParoquiasComunidade.configurar({ client })`, `carregar()`, `listar()`, `comporIgrejas(...)`; `ParoquiasRegistro.iniciar({ comunidade, dados, mapa, auth, aoSalvar })`; `Dados.geocodificarEndereco` já existe.

- [ ] **Step 1: Inicialização e mesclagem**

- No topo: `var Comunidade = window.ParoquiasComunidade || null;` e `var Registro = window.ParoquiasRegistro || null;` (não entrar no guard de indisponibilidade; a página funciona sem eles). Se `Comunidade` existir: `Comunidade.configurar({ client: window.catolicWebSupabase || null });`.
- `carregarArea()`: na resolução, `var igrejas = Comunidade ? Comunidade.comporIgrejas(resultado.igrejas, Comunidade.listar(), { limites: limites }) : resultado.igrejas;` e aplicar. Passar a devolver a Promise de `Dados.buscarPorArea(...).then(ok, falha)` (retornar o resultado do `.then`).
- `carregarPerto(usuario)`: na resolução, `var igrejas = Comunidade ? Comunidade.comporIgrejas(lista, Comunidade.listar(), { usuario: usuario, raioKm: RAIO_PERTO_KM }) : lista;` e aplicar. Se a lista final ficar vazia, mantém a mensagem existente de raio.
- `tratarFalha(seq, mensagem)` → `finalizar(fb)`, quando `fb` existir: `var lim = limitesVisiveis(); var igrejas = lim && Comunidade ? Comunidade.comporIgrejas(fb.igrejas || [], Comunidade.listar(), { limites: lim }) : (fb.igrejas || []); aplicarResultados(igrejas, []);`.
- Bloco de início: em vez de chamar `atualizarChips(); carregarArea();` direto, fazer:
  ```js
  var cargaComunidade = Comunidade ? Comunidade.carregar().catch(function () { return []; }) : Promise.resolve([]);
  cargaComunidade.then(function () {
    atualizarChips();
    carregarArea();
  });
  ```

- [ ] **Step 2: Cartão, popup e detalhe para registros da comunidade**

- `criarCartao(igreja)`: na `.paroquias-card-meta`, quando `igreja.community`, acrescentar `<span class="paroquias-card-selo-comunidade">` com ícone `fa-users` e texto `(igreja.communityKind === 'chapel' ? 'Capela' : 'Paróquia') + ' cadastrada pela comunidade'`.
- `conteudoPopup(igreja)`: quando `igreja.community`, acrescentar antes da próxima celebração um `<span class="paroquias-popup-comunidade">` com o mesmo texto.
- `preencherDetalhe(detalhe, igreja)`:
  - A frase de vazio ("Esta paróquia ainda não tem horários…") para `igreja.community` é `'Esta paróquia ainda não tem horários cadastrados.'`; para as demais permanece a atual com "base do Ember".
  - Nos blocos de `texts`, quando `igreja.community` e `texto.kind === 'outros'`, o título é `'Observações'` (em vez de "Horários informados pela paróquia").
  - O bloco `.paroquias-detalhe-verificacao`: se `igreja.community`, montar `'Registro feito por um usuário da comunidade' + (formatarDataIso(igreja.createdAt) ? ' em ' + formatarDataIso(igreja.createdAt) : '') + '. Confirme os horários com a paróquia.'` (texto puro, sem link do Ember). Caso contrário, manter exatamente o bloco atual.

- [ ] **Step 3: Fluxo pós-salvamento e inicialização do painel**

Antes do bloco "início", registrar o painel:

```js
if (Registro && el.mapa) {
  Registro.iniciar({
    comunidade: Comunidade,
    dados: Dados,
    mapa: mapa,
    auth: window.catolicWebSupabase || null,
    aoSalvar: aoRegistrar
  });
}
```

`aoRegistrar(igreja)` (declarada no IIFE):

- Limpa campos e estado dos filtros: `el.buscaParoquia.value = ''`, `el.filtroHorario.value = 'todos'`, `el.filtroPeriodo.value = 'todos'`, `estado.buscaParoquia = ''`, `estado.faixaHorario = 'todos'`, `estado.periodo = 'todos'`; `estado.tipo = 'todos'` e `atualizarChips()`.
- Invalida caches (`cacheVisiveisFonte = null`, `cacheAgendaChave = ''`), zera `estado.selecionadaId`/`estado.expandidaId`, define `estado.modo = 'area'` e `estado.rotuloArea = null`.
- Se `igreja` tiver `lat`/`lng` numéricos: `moverMapa(function () { mapa.setView([igreja.lat, igreja.lng], 15, { animate: false }); });`.
- Chama `var promessa = carregarArea();` e, em `promessa.then(...)`: se `igrejaPorId(igreja.id)` existir, `definirStatus('Paróquia registrada. Ela já aparece para todos os usuários.');` (use "Capela registrada..." quando `igreja.communityKind === 'chapel'`).

- [ ] **Step 4: Verificar sintaxe**

Run: `node --check paginas/paroquias.js`
Expected: sem saída (sucesso).

---

### Task 7: Verificação final e checklist manual

**Files:**
- Test: `scripts/paroquias-core.test.js`, `scripts/paroquias-dados.test.js`, `scripts/paroquias-comunidade.test.js`

- [ ] **Step 1: Rodar toda a suíte Node e checagens de sintaxe**

Run:
```
node --test scripts/paroquias-core.test.js scripts/paroquias-dados.test.js scripts/paroquias-comunidade.test.js
node --check paginas/paroquias-comunidade.js
node --check paginas/paroquias-registro.js
node --check paginas/paroquias.js
node --check paginas/paroquias-dados.js
```
Expected: todos os testes passam; nenhum erro de sintaxe.

- [ ] **Step 2: Conferir a migração SQL e avisar o dono**

Conferir que `supabase/migrations/20261229140000_community_churches.sql` existe e contém tabela, trigger, grants e as duas policies. Informar no resumo final que ela precisa ser aplicada manualmente no SQL Editor do Supabase antes de o cadastro funcionar em produção.

- [ ] **Step 3: Checklist manual no navegador** (servir a pasta com um servidor estático local, ex.: `python -m http.server` ou equivalente já disponível)

1. Abrir `paginas/paroquias.html` deslogado; página carrega paróquias normalmente; clicar em "Registrar paróquia/capela" → painel abre com aviso de login e link "Entrar"; formulário oculto.
2. Logar em `perfil.html`, voltar e abrir o painel → formulário visível.
3. Preencher nome, cidade, UF, endereço e "Localizar pelo endereço" → coordenadas definidas e status confirma; enviar → painel fecha, mapa centraliza, cartão aparece selecionado na lista com selo de comunidade e rodapé próprio; status de sucesso visível.
4. Repetir com "Escolher no mapa" (clique no mapa) e um horário de Missa de domingo → cartão mostra próxima celebração; chip "Missa" e filtro de horário/período incluem o registro.
5. Abrir a mesma página em janela anônima (deslogado) → registro aparece no mapa e na lista; deslogado não consegue abrir o formulário.
6. Com a migração ainda não aplicada (ou tabela ausente): página continua funcionando com Ember/fallback; painel mostra aviso de indisponível; nenhum erro bloqueante.
7. Deixar a sessão expirar (ou limpar o storage) com o painel aberto e tentar salvar → mensagem "Sua sessão expirou. Entre novamente para registrar." e os campos continuam preenchidos.
8. Testar filtro de nome ativo ou modo "Perto de mim" e salvar um registro novo → filtros são limpos, modo passa a área e o novo registro fica visível.
9. Geocodificar endereço inexistente → mensagem de endereço não encontrado; envio sem coordenadas é bloqueado com "Escolha a localização no mapa ou localize pelo endereço."
10. Conferir tema claro e escuro e largura de celular (~360 px) no painel e nas linhas de horário.
