# Edição de paróquias da comunidade e pedidos de atualização — design

Data: 2026-12-29
Escopo: página `paginas/paroquias.html` (Paróquias Próximas)
Tamanho: pequeno projeto (migração SQL + evolução dos módulos JS + painel de pedido + integração + testes)

## Intenção e porquê

Hoje qualquer usuário logado pode cadastrar paróquias/capelas pela comunidade
(`community_churches`), mas ninguém consegue corrigir um registro depois. Dados
de endereço, horários e localização mudam, e o destino atual é deixar o registro
errado para sempre.

O dono do site quer que:

- o usuário que registrou uma paróquia/capela da comunidade possa editá-la,
  desde que esteja logado;
- a permissão de edição seja do usuário que registrou o registro (`created_by`),
  garantida também no banco;
- paróquias que **não** foram registradas pela comunidade (dados do Ember ou do
  fallback local) não possam ser editadas; em vez disso o usuário envia uma
  mensagem para o dev atualizar.

Decisões do dono do site na conversa:

- A mensagem ao dev é salva em uma tabela do Supabase; o dev lê os pedidos no
  painel/SQL Editor.
- Só usuário logado pode enviar pedido de atualização.
- O pedido é vinculado à conta (`auth.uid()`); não há leitura pública dos
  pedidos.
- Paróquia da comunidade registrada por outro usuário não mostra "Editar" nem
  "Solicitar atualização" (a regra de permissão vale só para o dono).

## Objetivos

- No cartão de uma paróquia/capela da comunidade, mostrar "Editar" somente
  quando o usuário logado é o dono do registro.
- "Editar" abre o painel de cadastro já existente em modo edição, preenchido com
  todos os campos e horários do registro; salvar faz `update` no Supabase e
  atualiza mapa, lista e cache sem recarregar a página.
- No cartão de uma paróquia que não é da comunidade (Ember/fallback), mostrar
  "Solicitar atualização"; o painel pede uma mensagem e a salva no Supabase
  vinculada ao usuário logado.
- Manter o comportamento atual quando Supabase/tabelas novas não existirem ou a
  sessão expirar: a página continua funcionando, com erro amigável no painel.

## Não-objetivos

- Excluir registros da comunidade.
- Transferir propriedade ou conceder permissão de edição a outro usuário.
- Editar dados vindos do Ember/fallback.
- Moderação/aprovação de pedidos, tela administrativa ou notificação por e-mail.
- Permitir que o usuário edite pedidos já enviados.
- Histórico de versões/auditoria de edições.

## Anti-objetivos (falha mesmo que funcione tecnicamente)

- Qualquer usuário logado conseguir editar registro de outro usuário alterando a
  requisição direto na API.
- Visitante anônimo conseguir gravar pedidos ou editar registros.
- Pedidos de atualização ficarem legíveis publicamente por outros usuários.
- A edição apagar horários existentes só por abrir o formulário.

## Restrições

- Site estático, sem build nem `package.json`. Novos scripts seguem o padrão
  existente: `paroquias-comunidade.js` em UMD (testável no Node) e módulos de DOM
  em IIFE que exportam no `window`, com identificadores e mensagens em pt-BR.
- Sem novas dependências. Supabase JS já é carregado via CDN e o cliente já é
  criado em `auth-client.js` como `window.catolicWebSupabase`.
- A migração SQL precisa ser aplicada manualmente no projeto Supabase
  (`jeabmxjrjqxoewmcxcgl`) pelo dono. O código lida graciosamente com a migração
  ausente.
- Layout e tema usam as variáveis CSS existentes e reaproveitam as classes
  `.paroquias-registro*` de `paroquias.css`, com suporte a claro/escuro.
- Testes com `node --test` (`node:test` + `node:assert/strict`).
- Não criar commits (o dono não pediu); mudanças ficam no working tree.

## Abordagens consideradas

1. **Reaproveitar o painel de cadastro e criar painel de pedido (escolhida)**:
   o formulário existente ganha modo criação/edição; um segundo painel simples
   cuida do pedido ao dev. Aproveita máscara de campos, geocodificação, escolha
   no mapa e linhas de horário já testados visualmente. A migração adiciona
   política de update, trigger também no update e a tabela de pedidos.
2. **Página separada de edição** (`paroquias-editar.html`): isolaria o fluxo,
   mas duplicaria formulário, Leaflet e geocodificação e obrigaria sair da
   página. Descartada por custo e pior experiência.
3. **Modais sobrepostos** para edição e pedido: exigiria novo CSS, foco preso e
   mais cuidado de acessibilidade sem ganho real sobre o painel existente.
   Descartada.

## Como foi decidido construir

### Banco de dados (Supabase)

Nova migração `supabase/migrations/20261229150000_community_church_edits_and_requests.sql`.

`community_churches`:

- `grant update on table public.community_churches to authenticated;`
- Policy nova `community_churches_update_own`:
  `for update to authenticated using ((select auth.uid()) = created_by) with check ((select auth.uid()) = created_by)`.
  O `using` restringe quais linhas podem ser alteradas; o `with check` impede
  trocar `created_by` para outro usuário.
- O trigger `community_churches_validar_services` passa a ser
  `before insert or update` (mesma função de validação existente), para que um
  `update` direto na API também não grave `services` inválidos/caros.
- Sem grant/policy de delete.

Tabela nova `public.community_church_update_requests`:

```sql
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

grant insert on table public.community_church_update_requests to authenticated;

alter table public.community_church_update_requests enable row level security;

drop policy if exists community_church_update_requests_insert_own on public.community_church_update_requests;
create policy community_church_update_requests_insert_own
  on public.community_church_update_requests for insert to authenticated
  with check ((select auth.uid()) = requested_by);
```

- Sem `grant select/update/delete` e sem policy de select para `anon` ou
  `authenticated`: usuários não conseguem ler pedidos (nem os próprios); o dev
  lê com service role / SQL Editor (inclusive fazendo join com `auth.users` para
  obter o e-mail de `requested_by`).
- `requested_by` usa o default `auth.uid()`; o payload do cliente não envia
  `requested_by`.

### `paginas/paroquias-comunidade.js`

Constante nova `TABELA_PEDIDOS = 'community_church_update_requests'`.

Alterações e acréscimos:

- `mapearRegistro(row)` passa a expor `createdBy: row.created_by || null` (além
  dos campos atuais, incluindo `community`, `communityKind`, `services`).
- `podeEditar(igreja, usuarioId)` (pura): `true` apenas quando `igreja.community`
  é verdadeiro, `usuarioId` e `igreja.createdBy` são strings não vazias e iguais.
- `servicosParaHorarios(services)` (pura): converte `services` válidos
  (`sanitizarServicos`) de volta para linhas do formulário
  `{ kind, dias, hora, note?, locationNote? }`.
  - `BYDAY` igual a `MO,TU,WE,TH,FR,SA,SU` → `dias: 'todos'`; `MO,TU,WE,TH,FR` →
    `'seg-sex'`; `MO,TU,WE,TH,FR,SA` → `'seg-sab'`; um único dia → o próprio
    código (`SU`, `MO`, ...). A comparação de conjunto ignora ordem.
  - Combinação arbitrária de dias (só possível via API direta) vira uma única
    linha com `dias` igual ao `BYDAY` normalizado em ordem canônica
    (`SU,MO,TU,WE,TH,FR,SA`, sem duplicatas). Assim o número de linhas nunca
    passa do número de serviços (máximo 30) e nenhum serviço é perdido.
  - `note`/`locationNote` válidos (≤ 200 caracteres) são copiados para a linha
    e reaplicados ao salvar; não aparecem como campos editáveis, só são
    preservados.
  - Serviços inválidos são ignorados; a ordem original é mantida.
- `validarFormulario`/`montarServicos` passam a aceitar `dias` no formato
  `todos|seg-sex|seg-sab|SU|MO|...` **ou** um `BYDAY` bruto
  (`^(SU|MO|TU|WE|TH|FR|SA)(,(SU|MO|TU|WE|TH|FR|SA))*$`, deduplicado e ordenado
  canonicamente). Também validam `note`/`locationNote`, quando presentes, como
  strings ≤ 200; `montarServicos` inclui esses campos só quando não vazios.
- `validarPedido(igreja, mensagem)` (pura): retorna `string[]` de erros:
  - igreja sem `id` ou sem `name`, ou `id` com mais de 500 caracteres:
    `'Paróquia inválida para o pedido.'`
  - mensagem trimada com menos de 10 ou mais de 1000 caracteres:
    `'Descreva o que precisa ser atualizado (10 a 1000 caracteres).'`
- `mensagemErroSupabase(erro, acao)` ganha parâmetro opcional `acao`
  (`'registrar'` por padrão; `'editar'` para update) para a frase de sessão:
  `'Sua sessão expirou. Entre novamente para registrar.'` ou
  `'Sua sessão expirou. Entre novamente para editar.'`. Demais traduções
  continuam iguais.
- `mensagemErroPedidoSupabase(erro)`: 401/`PGRST301`/jwt/session →
  `'Sua sessão expirou. Entre novamente para enviar o pedido.'`; `23514` →
  `'Confira a mensagem e tente novamente.'`; tabela ausente
  (`42P01`/`PGRST205`) → `'Envio de pedido indisponível neste momento. Tente novamente mais tarde.'`;
  rede (`TypeError`/fetch/network) →
  `'Não foi possível enviar agora. Verifique sua conexão e tente novamente.'`;
  senão `'Não foi possível enviar agora. Tente novamente.'`.
- `atualizar(id, dados)`:
  - sem cliente → rejeita `Error('Cadastro indisponível neste momento.')`;
  - valida com `validarFormulario(dados)`; erro com `mensagens` iguais ao
    `salvar`;
  - `id` aceita `'comunidade-<uuid>'` ou o uuid puro (remove o prefixo); id
    vazio → rejeita `Error('Registro inválido.')`;
  - monta o mesmo `payload` de `salvar` (`kind`, `name`, `address`, `city`,
    `region`, `lat`, `lng`, `phone`, `url`, `notes`, `services`), sem
    `created_by`;
  - `cliente.from('community_churches').update(payload).eq('id', idBanco).select().single()`;
  - erro: `mensagemErroAtualizacao(erro)` — `42501`, `PGRST116` ou status 403 →
    `'Você não tem permissão para editar este registro.'`; tabela ausente
    (`42P01`/`PGRST205`) → `'Edição indisponível neste momento. Tente novamente mais tarde.'`;
    demais casos → `mensagemErroSupabase(erro, 'editar')`;
  - mapeia `data`; substitui o item correspondente no cache (pelo `id`) ou
    insere no início se não existir; retorna a igreja mapeada.
- `enviarPedidoAtualizacao(igreja, mensagem)`:
  - sem cliente → rejeita `Error('Envio de pedido indisponível neste momento. Tente novamente mais tarde.')`;
  - valida com `validarPedido`; erro com `mensagens`;
  - payload: `{ church_id: String(igreja.id), church_name: limitar(texto(igreja.name), 300), church_address: limitar(texto(igreja.address), 500) || null, church_city: limitar(texto(igreja.city), 200) || null, church_region: limitar(texto(igreja.region), 100) || null, message: texto(mensagem) }`.
    `limitar` corta o snapshot no tamanho da coluna (dados do Ember/fallback podem
    trazer `region` como `"São Paulo"` ou `"SP, 15014-170"`; o snapshot não é
    usado como UF, só como contexto para o dev).
  - `cliente.from(TABELA_PEDIDOS).insert(payload)` sem `.select()`;
  - erro → rejeita `Error(mensagemErroPedidoSupabase(erro))`; sucesso → resolve
    `true` (não altera o cache de igrejas).

### `paginas/paroquias-registro.js` (criação + edição)

- `iniciar(opcoes)` aceita também `aoEditar(igreja)` e `aoAbrir()` opcionais.
- Estado interno `editandoId` (null = criação).
- `criarLinhaHorario(valores)` aceita valores iniciais opcionais
  (`kind`, `dias`, `hora`, `note`, `locationNote`) e seleciona a opção
  correspondente; sem valores, mantém os padrões atuais.
  - Se `dias` for um `BYDAY` bruto sem opção fixa, adiciona uma `<option>`
    temporária com esse valor e rótulo legível em pt-BR (ex.: `MO,WE` →
    `Segunda, Quarta`).
  - `note`/`locationNote` ficam guardados em `data-*` da linha (não há campo na
    interface) e `coletarHorarios()` os devolve junto com `kind`/`dias`/`hora`.
- `abrir()` (botão "Registrar paróquia/capela"):
  - se havia edição em andamento, limpa o formulário e volta ao modo criação;
  - restaura título `'Registrar paróquia ou capela'` e botão `'Registrar'`;
  - chama `aoAbrir()` (para fechar o painel de pedido, se aberto);
  - comportamento de sessão/indisponível atual permanece.
- `abrirEdicao(igreja)`:
  - abre o mesmo painel, limpa erro/status, deixa pronto para checar sessão;
  - se faltar `comunidade`/`dados`/`mapa`/`auth` → mostra `#registro-indisponivel`;
  - chama `auth.auth.getSession()`:
    - sem sessão → mostra `#registro-login-aviso` (link para `perfil.html`) e
      esconde o formulário;
    - sessão cujo `user.id` não é `igreja.createdBy` → mostra novo aviso
      `#registro-permissao-aviso` (`'Você não tem permissão para editar este registro.'`)
      e esconde o formulário;
    - dono → preenche o formulário, define `editandoId = igreja.id`, título
      `'Editar paróquia ou capela'` e botão `'Salvar alterações'`, mostra o
      formulário e foca o nome.
  - preenchimento: `kind` (`communityKind`), `name`, `address`, `phone`, `city`,
    `region`, `url`, `notes`; `lat`/`lng` com `definirCoordenadas` e marcador
    temporário no ponto atual; status
    `'Localização atual do registro. Ajuste pelo endereço ou mapa se precisar.'`;
    linhas de horário criadas a partir de `comunidade.servicosParaHorarios(igreja.services)`.
- `fechar()`: além do comportamento atual, se `editandoId` estiver definido,
  sai do modo edição, limpa o formulário e restaura título/botão padrão.
- Submit:
  - em modo edição chama `comunidade.atualizar(editandoId, dadosFormulario)` e,
    em sucesso, `aoEditar(igreja)`; em criação continua `comunidade.salvar` e
    `aoSalvar(igreja)`;
  - durante o envio: botão desabilitado com `'Salvando…'` (edição) ou
    `'Registrando…'` (criação);
  - em erro: mantém o formulário preenchido e mostra a mensagem recebida
    (`erro.mensagens.join(' ')` ou `erro.message`) em `#registro-erro`.
- Retorno de `iniciar`: `{ abrir, fechar, abrirEdicao }`.

### `paginas/paroquias-pedido.js` (novo módulo de DOM)

IIFE que exporta `window.ParoquiasPedido = { iniciar: iniciar }`.

- `iniciar(opcoes)` lê `#painel-pedido-paroquia`, `#form-pedido-paroquia` e os
  demais IDs do painel de pedido; retorna `null` se faltarem painel/form.
  Opções: `comunidade`, `auth`, `aoEnviar(igreja)`, `aoAbrir()`.
- Retorno: `{ abrir(igreja), fechar() }`.
- `abrir(igreja)`:
  - guarda a igreja atual, mostra o painel, limpa erro/status e textarea;
  - texto de contexto em `#pedido-contexto`: `'Local: ' + igreja.name` +
    endereço/cidade/UF quando existirem (via `textContent`);
  - chama `aoAbrir()` (fecha o painel de registro, se aberto);
  - se faltar `comunidade`/`auth`/`getSession` → mostra
    `#pedido-indisponivel`;
  - `auth.auth.getSession()`: sem sessão → `#pedido-login-aviso` e formulário
    oculto; com sessão → formulário visível e foco em `#pedido-mensagem`.
- `fechar()`: esconde painel, limpa textarea/erro/status e devolve o foco ao
  elemento que estava focado antes de abrir (se ainda estiver no DOM).
- Submit:
  - `preventDefault()`; limpa erro; bloqueia reenvio; desabilita
    `#btn-enviar-pedido` com texto `'Enviando…'`;
  - chama `comunidade.enviarPedidoAtualizacao(igrejaAtual, mensagem)`;
  - sucesso: restaura botão, limpa, fecha e chama `aoEnviar(igrejaAtual)`;
  - erro: mantém o texto digitado e mostra a mensagem em `#pedido-erro`.
- Botões `#btn-fechar-pedido` e `#btn-cancelar-pedido` fecham.

### Integração em `paginas/paroquias.js`

- Topo: `var auth = window.catolicWebSupabase || null;` e
  `var Pedido = window.ParoquiasPedido || null;`.
- `estado` ganha `usuarioId: null`.
- Helper `carregarUsuarioId()`: resolve o id do usuário via
  `auth.auth.getSession()`; sem auth/erro/sem sessão resolve `null`.
- Início: em vez de esperar só `Comunidade.carregar()`, aguarda
  `Promise.all([cargaComunidade, carregarUsuarioId()])`; grava
  `estado.usuarioId` e só então chama `atualizarChips(); carregarArea();`.
- `criarCartao(igreja)` (nas ações do cartão):
  - se `Comunidade.podeEditar(igreja, estado.usuarioId)` → botão
    `Editar` (`fa-pen`, `data-acao="editar"`) que chama
    `instanciaRegistro.abrirEdicao(igreja)`;
  - se `!igreja.community` e `Pedido` existir → botão
    `Solicitar atualização` (`fa-comment-dots`, `data-acao="solicitar"`) que
    chama `instanciaPedido.abrir(igreja)`.
  - Paróquia da comunidade de outro usuário não recebe nenhum dos dois botões.
- Inicialização dos módulos (antes do carregamento inicial):
  ```js
  var instanciaRegistro = null;
  var instanciaPedido = null;
  if (Registro && el.mapa) {
    instanciaRegistro = Registro.iniciar({
      comunidade: Comunidade, dados: Dados, mapa: mapa, auth: auth,
      aoSalvar: aoRegistrar, aoEditar: aoEditar,
      aoAbrir: function () { if (instanciaPedido) instanciaPedido.fechar(); }
    });
  }
  if (Pedido && Comunidade) {
    instanciaPedido = Pedido.iniciar({
      comunidade: Comunidade, auth: auth, aoEnviar: aoEnviarPedido,
      aoAbrir: function () { if (instanciaRegistro) instanciaRegistro.fechar(); }
    });
  }
  ```
- `aoRegistrar(igreja)` e `aoEditar(igreja)` compartilham um helper que limpa
  filtros locais/chips, sai do modo "Perto de mim", zera seleção/expansão,
  invalida caches, centraliza o mapa nas coordenadas do registro (zoom 15) e
  chama `carregarArea()`. No `.then`, se o registro estiver visível, mostra:
  - criação: `'Paróquia registrada. Ela já aparece para todos os usuários.'`
    (ou `'Capela registrada...'`);
  - edição: `'Paróquia atualizada. As alterações já aparecem para todos os usuários.'`
    (ou `'Capela atualizada...'`).
- `aoEnviarPedido(igreja)`: `definirStatus('Pedido de atualização enviado ao desenvolvedor.')`.
- `conteudoPopup` não muda; as ações novas ficam nos cartões.

### HTML e CSS

`paginas/paroquias.html`:

- Ajustar o aviso de login do registro para mencionar edição:
  `Entre na sua conta para registrar ou editar uma paróquia ou capela.`
- Adicionar `#registro-permissao-aviso` (hidden) dentro do painel de registro.
- Adicionar, depois do painel de registro, a seção
  `#painel-pedido-paroquia` (classe `paroquias-registro`, `hidden`) com:
  - topo com `#titulo-pedido-paroquia` (`Solicitar atualização ao desenvolvedor`)
    e `#btn-fechar-pedido`;
  - `#pedido-login-aviso` com link para `perfil.html`;
  - `#pedido-indisponivel`;
  - `#form-pedido-paroquia` (`novalidate`, `hidden`) contendo:
    - `#pedido-contexto` (classe `paroquias-registro-dica` + `paroquias-registro-observacoes`);
    - label `#pedido-mensagem` (textarea, maxlength 1000, obrigatório) com
      rótulo `O que precisa ser atualizado? *`;
    - `#pedido-erro` (`role="alert"`, hidden), `#pedido-status` (`role="status"`);
    - ações `#btn-enviar-pedido` (`Enviar pedido`) e `#btn-cancelar-pedido`
      (`Cancelar`).
- Incluir `<script src="paroquias-pedido.js"></script>` antes de `paroquias.js`.

`paginas/paroquias.css`:

- Reaproveitar `.paroquias-registro*`; adicionar apenas o necessário:
  `#form-pedido-paroquia` com `grid-template-columns: 1fr` (ou manter 2
  colunas com todos os filhos ocupando `1 / -1`) e `.paroquias-registro-aviso`
  já cobre os avisos. Nenhuma variável de tema nova.

### Mensagens de erro e bordas

- Sessão expirada ao editar: `'Sua sessão expirou. Entre novamente para editar.'`
- Sem permissão no update (corrida/RLS): `'Você não tem permissão para editar este registro.'`
- Migração de update ausente: `'Edição indisponível neste momento. Tente novamente mais tarde.'`
  (quando o erro for tabela/coluna ausente; se o Postgres responder apenas
  permissão, cai na mensagem de permissão).
- Sessão expirada ao pedir: `'Sua sessão expirou. Entre novamente para enviar o pedido.'`
- Tabela de pedidos ausente: `'Envio de pedido indisponível neste momento. Tente novamente mais tarde.'`
- Pedido com mensagem curta/longa: `'Descreva o que precisa ser atualizado (10 a 1000 caracteres).'`
- Erros de edição/pedido aparecem no próprio painel; formulário permanece
  preenchido para o usuário tentar de novo.

## Testes e verificação

- `scripts/paroquias-comunidade.test.js` (estender o cliente falso com
  `update(...).eq(...).select().single()` e `insert` na tabela de pedidos):
  - `mapearRegistro` mapeia `created_by` para `createdBy` (e `null` quando
    ausente).
  - `podeEditar` cobre dono, outro usuário, não-comunidade, usuário vazio e
    `createdBy` ausente.
  - `servicosParaHorarios`: grupos `todos`/`seg-sex`/`seg-sab`, dia único,
    combinação arbitrária devolvida como uma linha com `dias` bruto
    normalizado, `note`/`locationNote` preservados, serviços inválidos
    ignorados, ordem e `kind`/`hora` preservados.
  - `montarServicos`/`validarFormulario` aceitam `dias` bruto e
    `note`/`locationNote` válidos (≤ 200), rejeitam nota longa e descartam
    campos vazios; `enviarPedidoAtualizacao` trunca os snapshots
    (`region`/nome/endereço/cidade longos do Ember/fallback) nos limites da
    tabela sem falhar.
  - `atualizar`: sem cliente rejeita; dados inválidos rejeitam sem chamar
    `update`; sucesso envia payload esperado (sem `created_by`), usa id sem
    prefixo, atualiza o cache sem duplicar e preserva `createdBy`; erros 401,
    42501/`PGRST116`/403, `PGRST205` e rede geram as mensagens definidas.
  - `validarPedido` valida igreja e tamanho da mensagem.
  - `enviarPedidoAtualizacao`: sucesso insere na tabela de pedidos com o payload
    esperado e resolve `true`; validação rejeita sem inserir; sem cliente
    rejeita; erros 401/tabela ausente/rede geram as mensagens definidas;
    `mensagemErroSupabase` com `acao: 'editar'` muda a frase de sessão.
- `scripts/paroquias-core.test.js` e `scripts/paroquias-dados.test.js` continuam
  passando sem alteração.
- Rodar:
  ```
  node --test scripts/paroquias-core.test.js scripts/paroquias-dados.test.js scripts/paroquias-comunidade.test.js
  node --check paginas/paroquias-comunidade.js
  node --check paginas/paroquias-registro.js
  node --check paginas/paroquias-pedido.js
  node --check paginas/paroquias.js
  ```
- Conferir a migração SQL com busca textual por grant/policy/trigger/tabela.
- Checklist manual (após o dono aplicar a migração no SQL Editor):
  1. Usuário A cria uma paróquia; A vê "Editar" no cartão; B (outra conta) não
     vê "Editar" nem "Solicitar atualização" nessa paróquia.
  2. A abre "Editar": campos, localização e horários vêm preenchidos; altera
     nome, horários e posição no mapa; salvar fecha o painel, centraliza o mapa
     e mostra "atualizada"; recarregar a página mantém as alterações; visitante
     anônimo vê os dados novos.
  3. B tenta `update` direto via API no registro de A → RLS bloqueia.
  4. A abre "Editar" e cancela/fecha → nada muda; reabrir em modo criação mostra
     formulário limpo e título "Registrar paróquia ou capela".
  5. Paróquia do Ember/fallback mostra "Solicitar atualização"; deslogado vê
     aviso de login; logado envia mensagem → linha nova em
     `community_church_update_requests` com `requested_by`, dados da paróquia e
     mensagem; status global confirma o envio.
  6. Outro usuário logado não consegue `select` na tabela de pedidos nem
     `insert` com `requested_by` de terceiro.
  7. Sem a migração aplicada, `paroquias.html` continua carregando Ember/fallback
     e os painéis mostram erros amigáveis.
  8. Sessão expirada com painel aberto: editar e enviar pedido mostram as
     mensagens de sessão e preservam os campos.

## O que fica para quem construir

- Detalhes visuais finos dos avisos e do botão "Solicitar atualização"
  (ícone/espaçamento), reaproveitando as classes existentes.
- Texto exato do contexto no painel de pedido (nome + endereço/cidade).
- Nomes de helpers internos não citados aqui.
- Escolher se o botão de pedido também aparece no detalhe expandido; o mínimo
  acordado é no cartão.
