# Meditação — método de São Francisco de Sales e temporizador — design

Data: 2026-12-31
Escopo: nova página `paginas/meditacao.html`, `meditacao.css`, `meditacao.js`,
`meditacao-core.js`, testes do núcleo, menus "Veja Mais" e busca do site
Tamanho: médio (página de conteúdo + temporizador interativo + integração em 19 páginas)

## Intenção e porquê

O dono do site pediu uma página "Meditação" no menu "Veja Mais" para explicar
o método de oração mental de São Francisco de Sales (Filoteia), reunir dicas de
outros santos e oferecer um temporizador guiado ou livre com um sino suave nas
transições.

O site já tem páginas de devoção (Terço, Exame de Consciência, santos, Bíblia),
mas faltava um guia prático de meditação. A página deve ser fiel à tradição
católica e ao texto salesiano, sem transformar a oração em técnica de
relaxamento nem em ferramenta de produtividade.

Decisões do dono do site na conversa:

- Em vez de uma divisão fixa de minutos, oferecer seis modos guiados: o usuário
  escolhe a etapa em que quer focar (`equilibrado`, `preparacao`, `consideracao`,
  `afeicoes`, `resolucoes`, `conclusao`). O modo `equilibrado` é a "hora
  completa".
- O temporizador guiado usa 60 minutos como referência, mas permite de 5 a 180
  minutos, com aviso **não bloqueante** acima de 60.
- O tempo livre permite de 1 a 180 minutos, com atalhos de 5, 10, 15, 20 e 30,
  e o mesmo aviso acima de 60.
- São Francisco de Sales fixa apenas o total de uma hora por dia; ele não fixa
  minutos para cada etapa. A divisão e os modos de foco são propostas práticas
  do site e precisam ser apresentados como tais.
- Sem novas imagens (para não gerar créditos em `image-credits.js`), sem
  Supabase/API/personalização por conta; sino sintetizado via Web Audio API.

## Objetivos

- Criar `paginas/meditacao.html` autônoma, no padrão visual e de tema do site,
  com link ativo no menu desktop e mobile.
- Apresentar o enquadramento católico: meditação é encontro com Deus, não
  esvaziamento da mente; não substitui sacramentos nem direção espiritual.
- Explicar as cinco etapas da Filoteia com citações e avisos práticos: Preparação
  (II, 1–4), Consideração (II, 5), Afeições (II, 6–8), Resoluções (II, 6) e
  Conclusão/ramalhete (II, 7), além de aridez, lugar e tempo, falhas e saída
  serena (II, 1, nn. 3–4 e 9; II, 8–9).
- Trazer dicas de Santa Teresa de Ávila, Santo Inácio de Loyola e Santa
  Teresinha do Menino Jesus, com referências verificadas.
- Oferecer temporizador guiado (cinco etapas, seis focos, total e etapas
  editáveis, restaurar sugestão) e livre (etapa única), com mistério opcional,
  sino suave controlável, pausa/retomada, pular etapa (guiado), encerrar e tela
  final com ramalhete espiritual.
- Persistir preferências e ramalhete apenas em `localStorage`, com fallback
  silencioso quando o armazenamento não estiver disponível.
- Manter acessibilidade e responsividade: teclado nas abas, foco explícito no
  fim, anúncios em região viva, alvos de toque confortáveis, tema claro/escuro,
  `prefers-reduced-motion` e ausência de rolagem horizontal em 390px.
- Adicionar "Meditação" ao menu "Veja Mais" das 19 páginas existentes (38 menus:
  desktop e mobile) e ao índice de busca `sitePages`.

## Não-objetivos

- Conta de usuário, sincronização em nuvem, notificações push ou histórico de
  sessões.
- Áudio gravado ou arquivos de sino; o som é sintetizado no navegador.
- Traduzir ou reproduzir a Filoteia inteira.
- Fixar minutos por etapa como se fossem regra de São Francisco de Sales.
- Bloquear o usuário que escolher mais de 60 minutos ou tratar 60 como limite
  absoluto de consciência.
- Detectar bloqueio de tela/aba (o temporizador usa timestamps; ao voltar, o
  tempo real decorrido é aplicado).

## Anti-objetivos (falha mesmo que funcione tecnicamente)

- Apresentar meditação como esvaziar a mente, relaxamento ou produtividade.
- Atribuir a Sales uma divisão de minutos que ele não prescreveu.
- Esconder ou suprimir o aviso salesiano acima de uma hora.
- Enviar dados do usuário para servidor ou gravar segredo no repositório.
- Depender de API/CDN para o temporizador funcionar.
- Reproduzir som sem gesto do usuário ou tocar sino mesmo desativado.
- Quebrar o menu ou a navegação das páginas existentes.

## Restrições

- Site estático, sem build nem `package.json`; JavaScript em pt-BR.
- `paginas/meditacao-core.js` em UMD (Node + navegador) para permitir testes
  puros; `paginas/meditacao.js` em IIFE de DOM, sem dependências novas.
- Sem novas imagens; ícones via Font Awesome já carregado.
- Sem Supabase ou chamadas de rede próprias; só `localStorage` e Web Audio API.
- Estilos com as variáveis de tema existentes (`theme.css`/`styles.css`),
  suporte a claro/escuro e `[hidden]`.
- Conteúdo e citações conferidos nas fontes listadas na própria página
  (Filoteia em português/CCEL, Livro da Vida, Catecismo 2558 e 2705).
- Testes com `node --test` (`node:test` + `node:assert/strict`).
- Não criar commits; mudanças ficam no working tree.

## Abordagens consideradas

1. **Divisão fixa de uma hora (rejeitada):** simples, porém obrigaria todos a
   rezar 5/20/20/5/10 min e sugeriria que Sales prescreveu essa divisão. Também
   não atendia quem quer focar em uma etapa.
2. **Perfis de foco com alocação proporcional e edição do total (escolhida):**
   o usuário escolhe a etapa em foco; o total é distribuído por pesos, pode ser
   ajustado, e as etapas continuam editáveis. Preserva a referência de uma hora
   sem engessar e deixa claro que a divisão é proposta do site.
3. **Cronômetro pomodoro com ciclos e metas (rejeitada):** descaracteriza a
   oração mental, incentiva produtividade e se afasta da Filoteia.
4. **Página com contador regressivo apenas por duração total (rejeitada):**
   não ensinaria o método nem acompanharia as etapas; o modo livre já cobre esse
   uso.

## Como foi decidido construir

### Conteúdo e citações

`paginas/meditacao.html` é organizada em:

- **Hero:** título "Meditação", frase de abertura, atalhos para o temporizador e
  o método, e nota "uma hora por dia (Filoteia, II, 1, n. 3)".
- **Três cartões de introdução:** "Não é esvaziar a mente" (CIC 2705), "Amor e
  prática das virtudes" (citação da Filoteia, II, 5) e "Uma hora por dia"
  (Filoteia, II, 1, n. 3; meditação não substitui Missa, sacramentos nem
  direção espiritual).
- **O método da Filoteia:** lista ordenada com as cinco etapas, cada uma com
  citação, resumo e orientações práticas. Inclui a imagem salesiana da abelha na
  flor, os colóquios, resoluções particulares e o ramalhete espiritual.
- **Avisos práticos:** aridez (II, 8–9), lugar e tempo (II, 1, nn. 3–4), se um
  dia falhar (II, 1, n. 9) e sair com suavidade (II, 7–8).
- **Dicas de outros santos:** Santa Teresa de Ávila (Livro da Vida, 8, 5), Santo
  Inácio de Loyola (EE 47 e 121–126, composição de lugar e aplicação dos
  sentidos) e Santa Teresinha (Manuscrito C, 25r; cf. CIC 2558), seguidas de
  nota eclesial (CIC 2705).
- **Temporizador:** citação literal de Filoteia, II, 1, n. 3 ("Emprega neste
  exercício uma hora por dia... Mas não prolongues mais este tempo, a não ser
  que o teu pai espiritual o tenha fixado expressamente."), configuração, player,
  tela final e região viva de anúncios.
- **Fontes e leituras:** links externos para Filoteia (Paulus, texto em
  português, capítulos comentados, CCEL), Livro da Vida e Catecismo (2558–2567 e
  2705–2708), com a ressalva de que a divisão de minutos e os modos de foco são
  propostas do site.

### Núcleo puro: `paginas/meditacao-core.js`

UMD que exporta:

- `STAGE_IDS`: `['preparacao', 'consideracao', 'afeicoes', 'resolucoes', 'conclusao']`.
- `ETAPAS`: id, nome e citação de cada etapa.
- `FOCOS`: seis itens com id, nome e descrição.
- `limitarMinutos(valor, minimo, maximo, padrao)`: converte para número, descarta
  inválidos/vazios/booleanos, usa `floor` e limita a faixa.
- `normalizarEtapas(valor)`: exige array de cinco inteiros entre 1 e 180 com soma
  ≤ 180; senão devolve `null`.
- `alocarMinutos(totalMinutos, focoId)`:
  - total limitado entre 5 e 180 (padrão 60);
  - pesos-base `Preparação 1, Consideração 4, Afeições 4, Resoluções 1,
    Conclusão 2`; a etapa em foco tem peso multiplicado por 3 (foco inválido ou
    `equilibrado` não altera pesos);
  - método do maior resto, com empate resolvido pelo índice da etapa;
  - quando o total é ≥ 5, garante ao menos 1 minuto em cada etapa, retirando o
    minuto extra da etapa com maior alocação.
  - Tabela verificada em 60 min:

    | Foco | Prepa. | Consid. | Afeições | Resol. | Conclusão |
    |------|--------|---------|----------|--------|-----------|
    | equilibrado (hora completa) | 5 | 20 | 20 | 5 | 10 |
    | preparação | 13 | 17 | 17 | 4 | 9 |
    | consideração | 3 | 36 | 12 | 3 | 6 |
    | afeições | 3 | 12 | 36 | 3 | 6 |
    | resoluções | 4 | 17 | 17 | 13 | 9 |
    | conclusão | 4 | 15 | 15 | 4 | 22 |

- `formatarTempo(segundos)`: `MM:SS`, invalidando negativos/não finitos para 0.
- `criarPlano(opcoes)`:
  - guiado: usa `etapasMinutos` se válidas; senão aloca `totalMinutos` (5–180)
    pelo foco; cada etapa vira `{ id, minutos, segundos }`;
  - livre: etapa única `{ id: 'livre', minutos, segundos }`, total limitado entre
    1 e 180 (padrão 15);
  - devolve `{ modo, totalSegundos, etapas }`.
- `localizarNoPlano(plano, decorridoSegundos)`: trabalha com segundos inteiros
  (piso), devolve `terminado`, `indiceEtapa`, tempos restantes e progressos;
  trata tempo negativo como zero e plano inválido com `criarPlano({})`.
- `sanitizarPreferencias(bruto)`: versão 1, padrões para entrada inválida,
  corrige foco/modo/etapas/total livre/som/volume para domínios válidos; quando
  as etapas são inválidas usa a divisão do foco (ou da hora completa).

### Página, estilos e acessibilidade

`paginas/meditacao.html`:

- Reaproveita cabeçalho/rodapé, `theme.css`/`styles.css`/`header.css`/
  `brilho.css`, `theme.js`, `image-credits.js`, `dropdowns.js` e scripts de
  conta/perfil como as demais páginas.
- IDs principais do temporizador:
  - abas `#tab-guiado` (selecionada) e `#tab-livre`;
  - painéis `#setup-guiado` e `#setup-livre` (`role="tabpanel"`);
  - `#focus-grid` (radios gerados por JS), `#guided-total` (min 5, max 180),
    chips `#guided-presets` (15/30/45/60), `#guided-warning`, `#stage-rows`,
    `#guided-sum`, `#restore-stages`;
  - `#free-total` (min 1, max 180), chips `#free-presets` (5/10/15/20/30),
    `#free-warning`;
  - `#meditation-mystery` (texto, 140 caracteres), `#bell-enabled`,
    `#bell-volume` (0–100), `#volume-label`, `#test-bell`, `#bell-support`;
  - `#start-timer`, `#timer-setup-card`, `#timer-player`, `#player-mode`,
    `#player-stage-count`, `#player-mystery`/`#player-mystery-text`,
    `#timer-ring` (variável CSS `--progress`), `#ring-time`, `#ring-label`,
    `#player-stage-citation`, `#player-stage-title`, `#player-stage-tip`,
    `#player-totals`, `#stage-rail`;
  - `#toggle-timer`, `#skip-stage`, `#end-timer`;
  - `#timer-finish` (`tabindex="-1"`), `#finish-summary`,
    `#spiritual-bouquet` (textarea, 600 caracteres), `#bouquet-status`,
    `#new-meditation`;
  - `#timer-announcement` fora do player (continua visível na tela final),
    `role="status" aria-live="polite" aria-atomic="true"`, classe `.sr-only`.
- `meditacao.css` usa tokens do tema, layout em coluna/grid, breakpoints para
  mobile, cartões com imagens de brilho existentes (`.bgs`), foco visível,
  alvos mínimos de 44px em chips/abas/botões/inputs, `.sr-only`, regras
  explícitas para `[hidden]` (para não ser sobrescrito por displays de grid/flex)
  e `prefers-reduced-motion` para reduzir animações.

### Lógica da interface: `paginas/meditacao.js`

- **Preferências:** carga via `readJson`/`writeJson` em
  `catolicWeb.meditacao.prefs.v1` (objeto com `versao`, `modo`, `foco`,
  `etapasMinutos`, `totalLivre`, `som`, `volume`), sempre sanitizado pelo núcleo;
  só é gravado após interação. Armazenamento indisponível não quebra a página.
- **Abas:** cliques e teclado (`ArrowLeft`, `ArrowRight`, `Home`, `End`) com
  `aria-selected`/`tabindex` e troca de painel; modo salvo nas preferências.
- **Focos:** seis radios gerados por DOM a partir de `Core.FOCOS`; trocar o foco
  redistribui o total atual entre as etapas e salva.
- **Etapas:** cinco inputs numéricos gerados por DOM; editar uma etapa limita o
  valor para que a soma não passe de 180 (mínimo 1 e máximo `180 - outras`),
  recalcula total/aviso e salva. "Restaurar divisão sugerida" reaplica o foco
  mantendo o total atual (limitado a 5–180). Chips guiados e livre definem total
  e redistribuem/restauram.
- **Avisos:** `setWarning` mostra `WARNING_TEXT` (citando Filoteia, II, 1, n. 3 e
  diretor espiritual) quando total > 60; não desabilita o botão de iniciar.
- **Sino:** `AudioContext` criado sob demanda no primeiro gesto; `playBell` agenda
  tons senoidais suaves (transição de etapa e final) conforme volume e
  `prefs.som`; sem `AudioContext`, controles ficam desabilitados e
  `#bell-support` aparece. "Ouvir exemplo" toca o sino sem iniciar sessão.
- **Sessão e player:**
  - `startSession` cria o plano com `Core.criarPlano`, guarda mistério (trim),
    `elapsedBase = 0`, `startedAt = Date.now()`, mostra player e oculta setup,
    monta trilho (guiado) ou esconde trilho/pular (livre), preenche citação/título
    e inicia intervalo de 250ms.
  - `tick` localiza o tempo decorrido, conclui quando termina, detecta mudança de
    etapa (toca sino de transição e anuncia "Etapa concluída: X. Agora: Y." no
    modo guiado), atualiza anel (progresso), tempo restante e totais.
  - `pauseSession` acumula `elapsedBase`, para o intervalo, libera Wake Lock e
    anuncia "Meditação pausada."; `resumeSession` reinicia `startedAt` sem contar
    o tempo pausado, retoma intervalo e anuncia "Meditação retomada.".
  - `skipStage` (somente guiado) avança `elapsedBase` para o fim da etapa atual e
    chama `tick`, que anuncia a próxima etapa.
  - `endSession` limpa intervalo, libera Wake Lock, volta à configuração e limpa
    anúncio.
  - `finishSession` oculta player, mostra tela final, monta resumo com duração e
    mistério, carrega ramalhete salvo, toca sino final, anuncia "Meditação
    concluída. Graças a Deus.", foca `#timer-finish` e zera sessão.
  - `visibilitychange`: ao voltar, recalcula tick e re-solicita Wake Lock
    (best-effort, erros ignorados).
- **Ramalhete:** `catolicWeb.meditacao.ramalhete.v1` com `{ texto,
  atualizadoEm }`; vazio remove a chave; status "Salvo neste navegador." ou
  "Não foi possível salvar neste navegador.".
- **Segurança de DOM:** conteúdo dinâmico (nomes/descrições, mistério, resumo,
  ramalhete) via `textContent`; sem `innerHTML` com dados do usuário.

### Integração no site

- Inserido `<li><a href="meditacao.html">Meditação</a></li>` logo após "Exame de
  Consciência" nos dois menus "Veja Mais" (desktop e mobile) das 19 páginas:
  `batismo.html`, `biblia.html`, `breviario.html`, `calendariolit.html`,
  `comunhao.html`, `confissao.html`, `crisma.html`, `extremauncao.html`,
  `igreja.html`, `index.html`, `liturgia.html`, `paroquias.html`,
  `patristica.html`, `sacramatri.html`, `sacraordem.html`, `santidade.html`,
  `search.html`, `terco.html` e `vocacoes.html` (38 links no total).
- Em `meditacao.html`, o próprio link recebe estado ativo nos menus desktop e
  mobile (2 links com `aria-current`/classe ativa).
- `paginas/search.js`: `"meditacao.html"` adicionado a `sitePages`.
- Nenhum arquivo de créditos de imagem alterado.

## Testes e verificação

- `scripts/meditacao-core.test.js` (22 testes): etapas/focos, hora completa
  5/20/20/5/10, redistribuição nos focos, soma preservada em várias durações,
  mínimo de 1 min por etapa, limites de total, `formatarTempo`, criação de planos
  guiado/livre e rejeição de etapas > 180, `localizarNoPlano` (etapa, restos,
  término, negativo, arredondamento) e `sanitizarPreferencias` (padrões,
  preservação, correção de campos, divisão do foco e valores não positivos).
- `node --test scripts/meditacao-core.test.js scripts/paroquias-core.test.js`:
  31 testes passando (22 + 9), sem falhas.
- `node --check` em `paginas/meditacao.js`, `paginas/meditacao-core.js` e
  `paginas/search.js`: sintaxe válida.
- Verificação E2E com Edge headless via CDP (Node 24 WebSocket) servindo o
  repositório por HTTP local e executando 60 asserções, todas aprovadas:
  - estado inicial (6 focos, divisão 5/20/20/5/10, avisos ocultos, abas,
    player/fim ocultos, 2 links de menu na página, preferências não gravadas
    antes de interagir);
  - layout sem rolagem horizontal em 1280×900 e 390×844;
  - foco nas Afeições (3/12/36/3/6), total 75 (4/15/45/4/7) com aviso;
  - edição de etapa (total 81), limite de 180 (109/15/45/4/7),
    "Restaurar divisão sugerida" (9/36/108/9/18) e chip de 60;
  - aba tempo livre, chips, total 75 com aviso, navegação por teclado nas abas;
  - volume/mudo e botão "Ouvir exemplo" sem exceções;
  - fluxo guiado de 5 min acelerado com relógio simulado: início, transição
    automática para Consideração, pausa (tempo não avança e não conta ao
    retomar), pular Consideração/Afeições, conclusão com resumo/mistério, foco
    na tela final e anúncio acessível;
  - ramalhete salvo e recarregado, nova meditação, encerrar sessão, fluxo livre
    de 1 min com conclusão;
  - recarga da página preservando modo livre, total 1, etapas, foco, volume,
    som e ramalhete;
  - nenhum erro JavaScript nem `console.error` durante todo o percurso.
- O E2E foi executado com script temporário fora do repositório
  (`%TEMP%\opencode\meditacao-e2e.js`), que sobe um servidor HTTP estático e
  controla o Edge por CDP; não foi adicionado ao projeto para não criar
  dependência de Edge/Windows.

## O que fica para quem construir

- O teste E2E não permitiu ouvir o áudio de fato em ambiente headless; validou
  apenas que Web Audio não lança exceções e que os controles ligam/desligam e
  persistem. A audição do timbre e volume do sino deve ser conferida
  manualmente em navegador comum.
- Wake Lock é best-effort e depende de suporte/permissão do navegador; a
  contagem por timestamps continua correta mesmo sem ele (inclusive ao voltar
  de outra aba).
- Os links de fontes externas (Filoteia, Livro da Vida, Catecismo) podem mudar
  de endereço; a página não depende deles para funcionar.
- Ajustes visuais finos do sino/anel e o texto exato das dicas podem ser
  refinados sem alterar o núcleo nem os contratos de IDs.
