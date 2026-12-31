# Meditação — Método de São Francisco de Sales e Temporizador — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Adicionar ao site uma página "Meditação" no menu "Veja Mais" que explique o método da Filoteia, reúna dicas de outros santos e ofereça um temporizador guiado (cinco etapas, seis focos, tempos editáveis) ou livre, com sino suave, acessível e com persistência local.

**Architecture:** Conteúdo estático em `paginas/meditacao.html` + `meditacao.css`. Núcleo puro em `meditacao-core.js` (UMD: alocação de minutos, planos, localização no tempo e sanitização de preferências), testado no Node. Interface em `meditacao.js` (IIFE de DOM: abas, edição de tempos, sino Web Audio, player por timestamps, Wake Lock best-effort, ramalhete em `localStorage`). Integração por inserção do link nos dois menus "Veja Mais" de 19 páginas e em `search.js`.

**Tech Stack:** HTML/CSS/JS vanilla (sem build), Bootstrap/Font Awesome e tema já existentes, Web Audio API, `localStorage`, `node:test` (Node v24).

**Spec:** `docs/superpowers/specs/2026-12-31-meditacao-design.md`

## Global Constraints

- Site estático, sem `package.json` e sem dependências novas.
- Scripts em pt-BR, identificadores e mensagens em português; `meditacao-core.js` em UMD, `meditacao.js` em IIFE de DOM.
- Nenhuma imagem nova (não alterar `image-credits.js`); nenhum Supabase/API/requisição própria.
- Não criar commits; mudanças ficam no working tree.
- Sales fixa uma hora por dia, não minutos por etapa: a divisão e os focos são propostas do site e o aviso acima de 60 min não bloqueia.
- Persistência apenas local e tolerante a falha (`try/catch`); renderizar dados do usuário com `textContent`.
- Citações conforme spec (Filoteia II, 1, n. 3; II, 1, nn. 3–4 e 9; II, 5; II, 6–8; II, 7–8; Teresa de Ávila, Livro da Vida 8, 5; Inácio, EE 47 e 121–126; Teresinha, Manuscrito C 25r / CIC 2558; CIC 2705).

## Review Focus

1. A divisão de 60 min precisa dar exatamente `[5,20,20,5,10]` no modo equilibrado e as seis tabelas de foco precisam fechar a soma sem etapa zerada a partir de 5 min. Verificação: Task 1 (`node --test scripts/meditacao-core.test.js`).
2. Tempo pausado não pode contar ao retomar, e a contagem deve usar o relógio real mesmo com a aba em segundo plano (timestamps). Verificação: Task 3 (pausa/retomada) e Task 5 (E2E com relógio simulado).
3. Total personalizado e edição de etapa nunca podem passar de 180 min; acima de 60 o aviso aparece sem desabilitar "Iniciar meditação". Verificação: Task 3 e Task 5 (total 75, etapa limitada a 109, aviso visível).
4. Dados inválidos em `localStorage` ou campos vazios não podem quebrar a página; ramalhete e preferências precisam sobreviver ao reload. Verificação: Task 1 (`sanitizarPreferencias`) e Task 5 (recarga).
5. O link novo não pode quebrar os menus existentes nem duplicar entradas; devem existir exatamente 2 links por página (desktop e mobile) nas 19 páginas. Verificação: Task 4 (contagem) e Task 5.

---

### Task 1: Núcleo puro e testes TDD

**Files:**
- Create: `paginas/meditacao-core.js`
- Test: `scripts/meditacao-core.test.js`

**Interfaces:**
- Produces (UMD em `window.MeditacaoCore`/`module.exports`):
  - `STAGE_IDS`, `ETAPAS`, `FOCOS`
  - `limitarMinutos(valor, minimo, maximo, padrao) -> number`
  - `normalizarEtapas(valor) -> number[] | null`
  - `alocarMinutos(totalMinutos, focoId) -> number[]`
  - `formatarTempo(segundos) -> 'MM:SS'`
  - `criarPlano({ modo, foco, etapasMinutos, totalMinutos }) -> { modo, totalSegundos, etapas: [{ id, minutos, segundos }] }`
  - `localizarNoPlano(plano, decorridoSegundos) -> { terminado, indiceEtapa, decorridoTotalSegundos, restanteEtapaSegundos, restanteTotalSegundos, progressoEtapa, progressoTotal }`
  - `sanitizarPreferencias(bruto) -> { versao, modo, foco, etapasMinutos, totalLivre, som, volume }`

- [x] **Step 1: Escrever os testes que falham**

Cobrir: constantes (5 etapas, 6 focos), hora completa `[5,20,20,5,10]`,
redistribuição dos focos em 60, soma preservada em várias durações/focos, mínimo
1 min por etapa a partir de 5, limite 5–180, `formatarTempo` (incluindo
inválidos), `criarPlano` guiado/livre e rejeição de etapas > 180,
`localizarNoPlano` (etapa/restos, arredondamento, término, negativo) e
`sanitizarPreferencias` (padrões, preservação, correção de campos, fallback para
divisão do foco, valores não positivos). Total: 22 testes.

- [x] **Step 2: Implementar `meditacao-core.js`**

Regras de alocação: pesos-base `preparacao:1, consideracao:4, afeicoes:4,
resolucoes:1, conclusao:2`; foco multiplica por 3; maior resto com empate pelo
índice; se total ≥ 5, garantir 1 min em cada etapa retirando da maior alocação.
Limites: guiado 5–180 (padrão 60), livre 1–180 (padrão 15), volume 0–1 (padrão
0.5). `localizarNoPlano` usa piso de segundos. Tabelas de 60 min conferidas:

```
equilibrado [5,20,20,5,10]
preparacao  [13,17,17,4,9]
consideracao[3,36,12,3,6]
afeicoes    [3,12,36,3,6]
resolucoes  [4,17,17,13,9]
conclusao   [4,15,15,4,22]
```

- [x] **Step 3: Rodar os testes do núcleo**

Run:
```
node --test scripts/meditacao-core.test.js
```
Expected: 22 testes passando, 0 falhas.

---

### Task 2: Página, estilos e acessibilidade

**Files:**
- Create: `paginas/meditacao.html`
- Create: `paginas/meditacao.css`

**Interfaces:**
- Produces IDs consumidos por `meditacao.js`: abas `#tab-guiado`/`#tab-livre`
  (`data-mode`), painéis `#setup-guiado`/`#setup-livre`, `#focus-grid`,
  `#guided-total`, `#guided-presets` (chips `data-minutos`), `#guided-warning`,
  `#stage-rows`, `#guided-sum`, `#restore-stages`, `#free-total`,
  `#free-presets`, `#free-warning`, `#meditation-mystery`, `#bell-enabled`,
  `#bell-volume`, `#volume-label`, `#test-bell`, `#bell-support`,
  `#start-timer`, `#timer-setup-card`, `#timer-player`, `#player-mode`,
  `#player-stage-count`, `#player-mystery`, `#player-mystery-text`,
  `#timer-ring`, `#ring-time`, `#ring-label`, `#player-stage-citation`,
  `#player-stage-title`, `#player-stage-tip`, `#player-totals`, `#stage-rail`,
  `#toggle-timer`, `#skip-stage`, `#end-timer`, `#timer-finish`,
  `#finish-summary`, `#spiritual-bouquet`, `#bouquet-status`,
  `#new-meditation`, `#timer-announcement`.

- [x] **Step 1: Montar o HTML**

Estrutura: hero; 3 cartões de introdução; seção `#metodo` com as 5 etapas
(Preparação II, 1–4; Consideração II, 5; Afeições II, 6–8; Resoluções II, 6;
Conclusão II, 7) e 4 avisos (aridez, lugar e tempo, falha, suavidade); dicas de
Teresa de Ávila, Inácio de Loyola e Teresinha + nota do CIC 2705; seção
`#temporizador` com citação da Filoteia II, 1, n. 3, abas, painéis, mistério,
sino, botão iniciar, player, tela final "Graças a Deus" com ramalhete e fontes.
Incluir `<script src="meditacao-core.js"></script>` antes de
`<script src="meditacao.js"></script>`, e os scripts/estilos padrão das demais
páginas. Região viva `#timer-announcement` fora do player. Nenhuma imagem nova.

- [x] **Step 2: Estilos e acessibilidade**

`meditacao.css` com tokens do tema (claro/escuro), `.bgs`, grid responsivo,
foco visível, alvos mínimos de 44px, `.sr-only`, `[hidden] { display: none
!important; }` para não ser sobrescrito por displays de grid/flex, anel com
`--progress` e `prefers-reduced-motion`. Abas com `role="tablist"`, painéis
`role="tabpanel"`, chips com `aria-pressed`, inputs com rótulos e limites
(min/max), botões com `type="button"`, `aria-label` onde necessário.

---

### Task 3: Lógica de interface, temporizador e persistência

**Files:**
- Create: `paginas/meditacao.js`

**Interfaces:**
- Consumes: `window.MeditacaoCore` e os IDs da Task 2.
- Produces: preferências em `catolicWeb.meditacao.prefs.v1` e ramalhete em
  `catolicWeb.meditacao.ramalhete.v1` (`{ texto, atualizadoEm }`).

- [x] **Step 1: Preferências, abas, focos e etapas**

Ler/sanitizar/salvar preferências com tolerância a `localStorage` indisponível.
Renderizar focos e etapas por DOM (`createElement`/`textContent`). Abas com
clique e teclado (`ArrowLeft`/`ArrowRight`/`Home`/`End`). Trocar foco redistribui
o total; editar etapa limita a `180 - outras` com mínimo 1; chips e "Restaurar
divisão sugerida" recalculam mantendo a faixa. Mostrar `WARNING_TEXT` quando
total > 60, sem bloquear.

- [x] **Step 2: Sino, player e conclusão**

`AudioContext` sob demanda a partir de gesto; `playBell('stage'|'finish')` com
tons senoidais suaves conforme `som` e `volume`; desabilitar controles e mostrar
`#bell-support` se Web Audio não existir; "Ouvir exemplo" toca sem iniciar
sessão. Player por timestamps (`startedAt`, `elapsedBase`, intervalo 250ms) com
anel (`--progress`), tempo restante, totais, trilho e mistério. `tick` detecta
mudança de etapa (sino + anúncio no guiado) e término. Pausa guarda o tempo e não
conta o período pausado; retomada reinicia `startedAt`. Pular etapa
avança ao fim da atual. Encerrar volta à configuração. Concluir mostra resumo com
duração/mistério, carrega ramalhete, toca sino final, anuncia, foca
`#timer-finish`. Wake Lock best-effort e `visibilitychange` recalculam o tick.
Ramalhete salvo ao digitar (vazio remove), status acessível.

- [x] **Step 3: Conferir sintaxe e ausência de XSS de DOM**

Run:
```
node --check paginas/meditacao-core.js
node --check paginas/meditacao.js
```
Expected: sem saída/erro. Revisar que nenhum dado dinâmico usa `innerHTML`.

---

### Task 4: Integração nos menus e na busca

**Files:**
- Modify: 19 páginas em `paginas/`: `batismo.html`, `biblia.html`,
  `breviario.html`, `calendariolit.html`, `comunhao.html`, `confissao.html`,
  `crisma.html`, `extremauncao.html`, `igreja.html`, `index.html`,
  `liturgia.html`, `paroquias.html`, `patristica.html`, `sacramatri.html`,
  `sacraordem.html`, `santidade.html`, `search.html`, `terco.html`,
  `vocacoes.html`
- Modify: `paginas/search.js`

- [x] **Step 1: Inserir o link nos dois menus "Veja Mais"**

Após cada
`<li><a href="confissao.html#exame-de-consciencia">Exame de Consciência</a></li>`,
inserir `<li><a href="meditacao.html">Meditação</a></li>` no menu desktop e no
mobile.
Não alterar outras entradas. Em `meditacao.html`, marcar o link como ativo nos
dois menus.

- [x] **Step 2: Adicionar à busca**

Em `paginas/search.js`, acrescentar `"meditacao.html"` ao array `sitePages`,
mantendo a ordem alfabética do bloco.

- [x] **Step 3: Conferir contagem**

Run (PowerShell):
```
$files = Get-ChildItem -LiteralPath "paginas" -Filter *.html
$total = 0; $pages = 0
foreach ($f in $files) {
  $c = Get-Content -LiteralPath $f.FullName -Raw
  $n = ([regex]::Matches($c, 'href="meditacao\.html"')).Count
  if ($f.Name -ne 'meditacao.html' -and $n -gt 0) { $pages++; $total += $n }
}
"pages=$pages links=$total"
```
Expected: `pages=19 links=38`; `meditacao.html` tem 2 links próprios; `search.js`
contém `"meditacao.html"`.

---

### Task 5: Verificação final

**Files:**
- Verify: `scripts/meditacao-core.test.js`, `scripts/paroquias-core.test.js`,
  `paginas/meditacao.js`, `paginas/meditacao-core.js`, `paginas/search.js`,
  `paginas/meditacao.html`, `paginas/meditacao.css`

- [x] **Step 1: Rodar testes e checagens de sintaxe**

Run:
```
node --test scripts/meditacao-core.test.js scripts/paroquias-core.test.js
node --check paginas/meditacao-core.js
node --check paginas/meditacao.js
node --check paginas/search.js
```
Expected: 31 testes passando (22 + 9), 0 falhas; checagens sem erro.

- [x] **Step 2: Validar a interface no Edge headless (CDP)**

Servir o repositório por HTTP local e controlar o Edge por CDP (script
temporário `%TEMP%\opencode\meditacao-e2e.js`, fora do repositório) cobrindo 60
asserções:

1. Estado inicial: 6 focos, divisão `5/20/20/5/10`, total guiado 60, livre 15,
   avisos ocultos, aba guiada ativa, player/fim ocultos, 2 links de menu e link
   ativo, preferências não gravadas antes de interagir.
2. Layout sem rolagem horizontal em 1280×900 e 390×844.
3. Foco nas Afeições `3/12/36/3/6`; total 75 `4/15/45/4/7` com aviso salesiano;
   editar etapa para 10 dá total 81; etapa 500 é limitada a 109 (total 180);
   "Restaurar divisão sugerida" gera `9/36/108/9/18` mantendo aviso; chip 60
   restaura `3/12/36/3/6` sem aviso.
4. Aba tempo livre, chips, total 75 com aviso, troca de abas por teclado.
5. Volume 25%, mudo/reativação e "Ouvir exemplo" sem exceções.
6. Guiado de 5 min (`1/1/1/1/1`) com `Date.now` acelerado: início, transição
   para Consideração com anúncio, pausa (tempo não avança), retomada mantendo
   etapa/restante, pular Consideração→Afeições→Resoluções, conclusão com resumo
   e mistério, foco na tela final, ramalhete salvo.
7. Nova meditação, encerrar sessão, fluxo livre de 1 min com conclusão e
   recarregamento do ramalhete salvo.
8. Recarregar a página: modo livre, total 1, etapas guiadas, foco, volume, som e
   ramalhete persistem.
9. Nenhum `exceptionThrown`/`console.error`/exceção de avaliação durante o
   percurso.

Expected: 60/60 verificações aprovadas e nenhum erro JavaScript.

- [x] **Step 3: Conferir documentação e escopo**

Confirmar que `docs/superpowers/specs/2026-12-31-meditacao-design.md` e este
plano descrevem o estado real, que não houve novas imagens/Supabase/commits e que
o aviso acima de 60 min permanece não bloqueante.
