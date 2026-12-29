# Registro de paróquias e capelas pela comunidade — design

Data: 2026-12-29
Escopo: página `paginas/paroquias.html` (Paróquias Próximas)
Tamanho: pequeno projeto (migração SQL + painel na página + módulo JS + integração + testes)

## Intenção e porquê

A página Paróquias Próximas só exibe dados da API do Ember e de um fallback local.
Muitas paróquias e capelas não estão nessa base. O dono do site quer um botão
"Registrar paróquia/capela" para que usuários autenticados cadastrem locais que
faltam, e que esses locais fiquem visíveis para todos os usuários (mapa + lista),
não apenas no navegador de quem cadastrou.

Decisão do dono do site: **só usuário logado pode registrar; o registro aparece
imediatamente para todos**.

## Objetivos

- Botão "Registrar paróquia/capela" na página `paroquias.html`, ao lado de
  "Perto de mim".
- Abre um painel/aba na própria página (sem sair de `paroquias.html`) com o
  formulário de cadastro.
- Apenas usuários autenticados (Supabase Auth já existente) conseguem enviar.
  Visitantes veem o painel com aviso e link para `perfil.html`.
- O registro é salvo no Supabase e aparece para qualquer visitante (logado ou
  não) no mapa e na lista, integrado aos filtros existentes: busca por nome,
  chips Missa/Confissão/Adoração, filtro de horário/período, busca por cidade,
  "Perto de mim" e modo fallback.
- Cadastro pede: tipo (paróquia/capela), nome, endereço, cidade, UF,
  localização (lat/lng), telefone e site opcionais, horários opcionais
  (estruturados: tipo, dias da semana, hora) e observações opcionais.
- Localização pode ser obtida de duas formas: geocodificação do endereço
  (Nominatim, já usado na busca de cidade) ou clicando no mapa.

## Não-objetivos

- Editar ou excluir registros pela interface (pode vir depois).
- Moderação/aprovação por administrador.
- Fotos, upload de arquivos, geocodificação reversa.
- Alterar dados vindos do Ember.
- Deduplicar automaticamente um cadastro da comunidade contra uma paróquia já
  existente no Ember.

## Anti-objetivos (falha mesmo que funcione tecnicamente)

- Qualquer visitante anônimo conseguir gravar na base.
- O cadastro ficar só no `localStorage` do autor e não aparecer para outros.
- Quebrar o carregamento da página quando o Supabase ou a nova tabela falharem.

## Restrições

- Site estático, sem build nem `package.json`. Scripts seguem o padrão UMD/IIFE e
  os comentários/identificadores em pt-BR de `paroquias-core.js`,
  `paroquias-dados.js` e `paroquias.js`.
- Sem novas dependências. Supabase JS já é carregado via CDN e o cliente já é
  criado em `auth-client.js` como `window.catolicWebSupabase`.
- Persistência compartilhada exige nova migração SQL em `supabase/migrations/`;
  a migração precisa ser aplicada manualmente no projeto Supabase
  (`jeabmxjrjqxoewmcxcgl`). O código lida graciosamente com a tabela ausente.
- Login continua acontecendo em `perfil.html` (não existe redirect de volta).
- Layout e tema usam as variáveis CSS já definidas (`--surface`, `--accent`,
  `--border`, `--fg`, `--fg-muted`, `--input-*`), com suporte a claro/escuro.
- Testes com `node --test` (`node:test` + `node:assert/strict`).

## Abordagens consideradas

1. **Só logado, publicação imediata (escolhida)**: tabela pública para leitura,
   escrita restrita a autenticados via RLS. Simples, segura contra anônimos,
   aproveita o login existente.
2. **Sem login**: qualquer visitante cadastra. Descartada por risco de spam/lixo.
3. **Só logado + moderação**: exigiria status pendente, tela de administração e
   regras de moderador. Descartada por ser bem mais trabalho do que o pedido.

## Como foi decidido construir

### Banco de dados (Supabase)

Migração nova `supabase/migrations/20261229140000_community_churches.sql`:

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

Sem update/delete nesta etapa. `created_by` não é exibido na interface.

`services` usa o mesmo formato do Ember: itens `{ kind, startTime, rrule }`, com
`kind` em `mass|confession|adoration`, `startTime` `"HH:MM"` e
`rrule: "FREQ=WEEKLY;BYDAY=..."`. Assim os horários cadastrados passam a
funcionar de graça em `ParoquiasCore.expandirHorarios`, `proximaCelebracao`,
chips e filtros de horário/período.

**Decisão minha (endurecimento de `services`)**: como o cadastro é aberto a
qualquer conta autenticada e a API do Supabase aceita inserts diretos, o
conteúdo de `services` é validado também no banco por um trigger
`before insert`, além da validação do formulário. O trigger rejeita item que
não seja objeto, `kind` fora de `mass|confession|adoration`, `startTime` fora
de `^([01][0-9]|2[0-3]):[0-5][0-9]$`, `rrule` fora de
`^FREQ=WEEKLY;BYDAY=(SU|MO|TU|WE|TH|FR|SA)(,(SU|MO|TU|WE|TH|FR|SA)){0,6}$`,
ou `note`/`locationNote` com mais de 200 caracteres. Na leitura,
`mapearRegistro` ainda descarta itens de `services` fora desse formato
(defesa em profundidade logo após a migração; qualquer registro inválido que
escapasse não chega à expansão de horários).

### Horários no formulário

Cada linha de horário tem: tipo (Missa/Confissão/Adoração), dias e hora.
Opções de dias: Todos os dias (`MO,TU,WE,TH,FR,SA,SU`), Segunda a sexta
(`MO,TU,WE,TH,FR`), Segunda a sábado (`MO,TU,WE,TH,FR,SA`), e cada dia
individual (Domingo `SU`, Segunda `MO`, Terça `TU`, Quarta `WE`, Quinta `TH`,
Sexta `FR`, Sábado `SA`). Botão "Adicionar horário" e remover por linha; zero
linhas é permitido. Máximo 30 linhas. Sem `endTime` nem notas por horário.

### Módulo novo `paginas/paroquias-comunidade.js`

UMD como `paroquias-dados.js`, exporta `ParoquiasComunidade` no navegador.
Carregado antes de `paroquias.js`. Responsabilidades:

- `configurar({ client, fetch })` para injeção nos testes.
- Funções puras (testáveis):
  - `mapearRegistro(row)`: converte linha do banco em objeto "igreja" no formato
    do Ember: `id: 'comunidade-' + row.id`, `name`, `address`, `city`,
    `region`, `lat`, `lng`, `timezone: 'America/Sao_Paulo'`, `phoneE164`
    (texto livre vindo de `phone`), `url`, `services`, `hasStructuredSchedule`
    (`services.length > 0`), `texts` (`[{ kind: 'outros', rawText: notes }]` se
    houver notas), `lastVerifiedAt: created_at`, `verifiedSource: 'community'`,
    `community: true`, `communityKind: 'parish'|'chapel'`.
  - `validarRegistro(dados)`: retorna lista de erros legíveis em pt-BR.
  - `montarServicos(linhas)`: converte linhas do formulário em `services`.
  - `comporIgrejas(igrejasEmber, comunidades, filtro)`: mescla sem duplicar por
    id; em modo área/fallback filtra comunidades pela caixa de limites visível;
    em modo perto filtra pelo raio e preenche `distanceKm` com
    `ParoquiasCore.distanciaKm`.
- `carregar()`: `select('*').order('created_at', { ascending: false }).limit(1000)`
  na tabela; guarda cache em memória; em erro resolve `[]` e avisa no console
  (não bloqueia a página).
- `listar()`: devolve as igrejas mapeadas em cache.
- `salvar(dados)`: valida, monta o registro e faz `insert(...).select().single()`;
  retorna a igreja mapeada do registro criado; lança erro com mensagem amigável.

### Integração em `paroquias.js`

- Script `paroquias-comunidade.js` incluído antes de `paroquias.js`.
- No início: aguarda `Comunidade.carregar()` (sucesso ou falha) antes de chamar
  `carregarArea()`; o texto "Carregando paróquias…" permanece nesse meio-tempo.
- `carregarArea()` e `carregarPerto()` mesclam as igrejas retornadas com
  `Comunidade.listar()` usando `comporIgrejas` (modo área: caixa `limitesVisiveis()`;
  modo perto: raio de `RAIO_PERTO_KM` ao redor de `estado.usuario`).
- `tratarFalha()` (fallback local) também mescla as comunidades visíveis na área.
- Cartão e popup:
  - badga textual no cartão/meta indicando "Cadastrada pela comunidade" e o tipo
    ("Paróquia" ou "Capela").
  - No detalhe (`preencherDetalhe`), para `igreja.community`, o rodapé de
    verificação diz que o registro foi feito por um usuário da comunidade e
    pede confirmação com a paróquia, em vez da atribuição ao Ember.
- Após salvar com sucesso: fecha o painel, limpa os filtros locais (busca por
  nome, horário, período) e volta o chip para "Todas", sai do modo "Perto de
  mim" indo para o modo área, centraliza o mapa no novo ponto (zoom 15),
  recarrega as comunidades e chama `carregarArea()`; mostra status
  "Paróquia/capela registrada. Ela já aparece para todos os usuários."
  **Decisão minha**: limpar filtros e modo "perto" garante que o registro
  recém-criado apareça no mapa e na lista, cumprindo a promessa da mensagem
  de sucesso. A alternativa (manter filtros e avisar que o registro está
  oculto) foi descartada por ser mais confusa.
- Falha ao carregar comunidades não gera aviso global; falha ao salvar mostra o
  erro no próprio formulário.

### Geocodificação em `paroquias-dados.js`

Nova função `geocodificarEndereco(consulta)`:

- GET em `https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=br&limit=1&q=<consulta>`
  com `Accept: application/json`, timeout e cache de 24 h (prefixo de cache
  existente, chave `endereco:<consulta normalizada>`).
- Retorna `{ lat, lng, nome }` ou `null` quando não encontra; erros seguem o
  padrão `ErroDados` já existente.

### Painel e formulário em `paroquias.html` / `paroquias.css`

- Botão `#btn-registrar-paroquia` (type `button`, ícone `fa-plus`,
  `aria-expanded`, `aria-controls="painel-registro-paroquia"`), dentro de
  `.paroquias-busca`, depois de "Perto de mim".
- Painel `<section id="painel-registro-paroquia" class="paroquias-registro" hidden>`
  entre a seção do topo e o layout do mapa, com:

  - Aviso de login (quando sem sessão): texto + link para `perfil.html`; o form
    fica escondido. A verificação de sessão ocorre toda vez que o painel abre.
  - Form `#form-registro-paroquia` com:
    - Tipo (select): Paróquia (`parish`) / Capela (`chapel`), padrão paróquia.
    - Nome (obrigatório, 2–160).
    - Endereço (opcional, até 200).
    - Cidade (obrigatório, 2–100) e UF (select obrigatório com as 27 UFs).
    - Localização (obrigatória): texto de orientação, botão "Localizar pelo
      endereço" (usa `geocodificarEndereco("endereco, cidade - UF")`), botão
      "Escolher no mapa" (ativa modo de escolha: próximo clique no mapa define
      o ponto e mostra marcador temporário; Esc ou novo clique no botão cancela),
      e exibição das coordenadas escolhidas. Coordenadas precisam estar dentro
      dos limites do Brasil.
    - Telefone (opcional, até 30) e Site (opcional, `http://` ou `https://`).
    - Horários: linhas dinâmicas (tipo, dias, hora) + "Adicionar horário";
      remover por linha; até 30 linhas.
    - Observações (textarea opcional, até 1000).
    - Botões "Registrar" e "Cancelar"; área de erro (`role="alert"`) e de status
      (`role="status"`).
  - Durante o envio, botão fica desabilitado com texto "Registrando…".
  - "Cancelar" limpa o formulário, sai do modo de escolha no mapa e fecha o
    painel, devolvendo o foco ao botão que abriu.
- Estilos em `paroquias.css` com as variáveis do tema, grade de 2 colunas em
  telas largas e 1 coluna no celular, alvos de toque ≥ 42 px, foco visível.

### Mensagens de erro

- Sem sessão ao enviar (sessão expirada): "Sua sessão expirou. Entre novamente
  para registrar."
- Falha de rede/timeout: "Não foi possível salvar agora. Verifique sua conexão
  e tente novamente."
- Violação de regra do banco/validação: "Confira os dados informados e tente
  novamente."
- Endereço não encontrado: "Endereço não encontrado. Ajuste o endereço ou
  escolha o ponto no mapa."

## Testes e verificação

- `node --test scripts/paroquias-core.test.js scripts/paroquias-dados.test.js scripts/paroquias-comunidade.test.js`
- Novo `scripts/paroquias-comunidade.test.js`: `mapearRegistro`,
  `validarRegistro`, `montarServicos`, `comporIgrejas` (área e perto, sem
  duplicar ids), `salvar`/`carregar` com cliente Supabase falso, incluindo
  falha de carregamento resolvendo lista vazia.
- `scripts/paroquias-dados.test.js`: casos de `geocodificarEndereco`
  (URL/params, cache, resposta vazia → `null`).
- Checklist manual: aplicar a migração no Supabase; deslogado o painel pede
  login; logado cadastrar com geocodificação e com clique no mapa; conferir
  cartão, mapa, filtros (Missa/Confissão, horário, nome) e "Perto de mim";
  abrir em janela anônima e ver o registro; aplicar migração ausente e conferir
  que a página continua funcionando.
- A migração SQL não é aplicada por mim (sem credenciais administrativas do
  projeto Supabase); o arquivo fica pronto para rodar no SQL Editor.

## O que fica para quem construir

- Escolher detalhes visuais finos do painel (espaçamentos, texto exato do
  selo "Cadastrada pela comunidade").
- Estrutura interna dos módulos e nomes de funções auxiliares não citados aqui.
- Ordem dos testes e pequenas mensagens de validação por campo.
