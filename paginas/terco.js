(() => {
  const mobileEffect = window.matchMedia('(max-width: 680px)');
  let lastReflectedCard = null;

  document.addEventListener('pointerdown', (event) => {
    if (!mobileEffect.matches) return;
    const card = event.target.closest('.bgs');
    if (!card || card === lastReflectedCard) return;
    lastReflectedCard = card;

    let currentCard = card;
    while (currentCard) {
      currentCard.classList.remove('is-reflecting');
      void currentCard.offsetWidth;
      currentCard.classList.add('is-reflecting');
      currentCard = currentCard.parentElement?.closest('.bgs') || null;
    }
  });

  document.addEventListener('animationend', (event) => {
    if (event.animationName !== 'rosary-mobile-reflection') return;
    event.target.classList.remove('is-reflecting');
  });

  const prayers = {
    sinal: `Em nome do Pai,\ne do Filho,\ne do Espírito Santo.\n\nAmém.`,
    credo: `Creio em Deus Pai todo-poderoso,\ncriador do céu e da terra.\nE em Jesus Cristo, seu único Filho, nosso Senhor,\nque foi concebido pelo poder do Espírito Santo;\nnasceu da Virgem Maria,\npadeceu sob Pôncio Pilatos,\nfoi crucificado, morto e sepultado;\ndesceu à mansão dos mortos;\nressuscitou ao terceiro dia;\nsubiu aos céus,\nestá sentado à direita de Deus Pai todo-poderoso,\nde onde há de vir a julgar os vivos e os mortos.\n\nCreio no Espírito Santo,\nna santa Igreja Católica,\nna comunhão dos santos,\nna remissão dos pecados,\nna ressurreição da carne\ne na vida eterna.\n\nAmém.`,
    pai: `Pai nosso que estais nos céus,\nsantificado seja o vosso nome;\nvenha a nós o vosso Reino;\nseja feita a vossa vontade,\nassim na terra como no céu.\nO pão nosso de cada dia nos dai hoje;\nperdoai-nos as nossas ofensas,\nassim como nós perdoamos a quem nos tem ofendido;\ne não nos deixeis cair em tentação,\nmas livrai-nos do mal.\n\nAmém.`,
    ave: `Ave, Maria, cheia de graça,\no Senhor é convosco.\nBendita sois vós entre as mulheres\ne bendito é o fruto do vosso ventre, Jesus.\nSanta Maria, Mãe de Deus,\nrogai por nós, pecadores,\nagora e na hora de nossa morte.\n\nAmém.`,
    gloria: `Glória ao Pai,\nao Filho\ne ao Espírito Santo.\nAssim como era no princípio,\nagora e sempre,\npor todos os séculos dos séculos.\n\nAmém.`,
    fatima: `Ó meu Jesus, perdoai-nos e livrai-nos do fogo do inferno;\nlevai as almas todas para o Céu,\nprincipalmente as que mais precisarem.`,
    salve: `Salve, Rainha, Mãe de misericórdia,\nvida, doçura e esperança nossa, salve!\nA vós bradamos,\nos degredados filhos de Eva.\nA vós suspiramos, gemendo e chorando\nneste vale de lágrimas.\nEia, pois, advogada nossa,\nesses vossos olhos misericordiosos a nós volvei.\nE depois deste desterro,\nmostrai-nos Jesus,\nbendito fruto do vosso ventre.\nÓ clemente, ó piedosa,\nó doce sempre Virgem Maria.\n\nAmém.\n\nRogai por nós, santa Mãe de Deus,\npara que sejamos dignos das promessas de Cristo.`
  };

  const groups = {
    gozosos: {
      name: 'Mistérios Gozosos', days: 'segunda-feira e sábado',
      mysteries: [
        ['A Anunciação do Anjo a Maria', 'Lc 1, 26-27', 'Estando Isabel no sexto mês, foi enviado por Deus o anjo Gabriel a uma cidade da Galileia, chamada Nazaré, a uma virgem desposada com um varão, chamado José, da casa de David; o nome da virgem era Maria.', 'que o Anjo Gabriel anunciou a Maria'],
        ['A Visitação de Maria a Isabel', 'Lc 1, 39-42', 'Naqueles dias, levantando-se Maria, foi com pressa às montanhas, a uma cidade de Judá. Entrou em casa de Zacarias, e saudou Isabel. Apenas Isabel ouviu a saudação de Maria, o menino saltou no seu ventre, e Isabel ficou cheia do Espírito Santo; e exclamou em alta voz: “Bendita és tu entre todas as mulheres, e bendito é o fruto do teu ventre.”', 'que Maria levou a Isabel'],
        ['O Nascimento de Jesus', 'Lc 2, 1-7', 'Naqueles dias, saiu um édito de César Augusto, prescrevendo o recenseamento de todo o mundo. José foi também da Galileia, da cidade de Nazaré, à Judeia, à cidade de David, que se chamava Belém, para se recensear juntamente com Maria, sua esposa, que estava grávida. Estando ali, completaram-se os dias em que devia dar à luz, e deu à luz o seu filho primogénito, e o reclinou numa manjedoura, porque não havia lugar para eles na estalagem.', 'que nasceu em Belém'],
        ['A Apresentação do Menino Jesus no Templo', 'Lc 2, 21-24', 'Depois que se completaram os oito dias para ser circuncidado o Menino, foi-lhe posto o nome de Jesus. Levaram-no a Jerusalém para o apresentar ao Senhor, segundo o que está escrito na lei: “Todo o varão primogénito será consagrado ao Senhor”; e ofereceram em sacrifício um par de rolas ou dois pombinhos.', 'que Maria e José apresentaram no Templo'],
        ['O Encontro do Menino Jesus no Templo', 'Lc 2, 41-47', 'Seus pais iam todos os anos a Jerusalém, pela festa da Páscoa. Quando chegou aos doze anos, indo eles a Jerusalém segundo o costume, ficou o Menino Jesus em Jerusalém, sem que seus pais o advertissem. Não o encontrando, voltaram a Jerusalém em busca dele. Três dias depois, encontraram-no no templo sentado no meio dos doutores, ouvindo-os e interrogando-os. Todos os que ouviam estavam maravilhados da sua sabedoria e das suas respostas.', 'que Maria e José encontraram no Templo']
      ]
    },
    luminosos: {
      name: 'Mistérios Luminosos', days: 'quinta-feira',
      mysteries: [
        ['O Batismo de Jesus no Jordão', 'Mt 3, 16-17', 'Logo que foi baptizado, Jesus saiu da água. E eis que se abriram os céus, e viu o Espírito de Deus descer como pomba, e vir sobre ele. E eis uma voz do céu: “Este é o meu Filho amado.”', 'que foi batizado no Jordão'],
        ['A Revelação de Jesus nas Bodas de Caná', 'Jo 2, 1-5', 'Três dias depois, celebraram-se umas bodas em Caná da Galileia, e encontrava-se lá a Mãe de Jesus. Foi também convidado Jesus com seus discípulos. Faltando o vinho, a Mãe de Jesus disse-lhe: “Não têm vinho.” Disse sua Mãe aos que serviam: “Fazei tudo o que ele vos disser.”', 'que se revelou nas bodas de Caná'],
        ['O Anúncio do Reino de Deus', 'Mc 1, 15', '“Está completo o tempo e aproxima-se o reino de Deus; fazei penitência, crede no Evangelho.”', 'que anunciou o Reino e chamou à conversão'],
        ['A Transfiguração de Jesus', 'Mt 17, 1-2', 'Seis dias depois, tomou Jesus consigo Pedro, Tiago e João, seu irmão, e levou-os aparte a um alto monte, e transfigurou-se diante deles. O seu rosto ficou refulgente como o sol, e as suas vestiduras tornaram-se luminosas de brancas que estavam.', 'que se transfigurou no monte'],
        ['A Instituição da Eucaristia', 'Mt 26, 26', 'Enquanto comiam, Jesus tomou pão, o benzeu, e o partiu, e deu-o a seus discípulos, dizendo: “Tomai e comei, isto é o meu corpo.”', 'que se deu a nós na Eucaristia']
      ]
    },
    dolorosos: {
      name: 'Mistérios Dolorosos', days: 'terça-feira e sexta-feira',
      mysteries: [
        ['A Agonia de Jesus no Horto', 'Mt 26, 38-39', '“A minha alma está numa tristeza mortal; ficai aqui e vigiai comigo.” Adiantando-se um pouco, prostrou-se com o rosto em terra: “Meu Pai, se é possível, passe de mim este cálice! Todavia não se faça como eu quero, mas sim como tu queres.”', 'que aceitou a vontade do Pai no Horto'],
        ['A Flagelação de Jesus', 'Mt 27, 26', 'Então soltou-lhes Barrabás. Quanto a Jesus, depois de o ter mandado flagelar, entregou-o para ser crucificado.', 'que foi flagelado por nossos pecados'],
        ['A Coroação de Espinhos', 'Mt 27, 27-29', 'Os soldados do governador conduziram Jesus ao Pretório e juntaram em volta dele toda a coorte. Depois de o despirem, lançaram sobre ele um manto carmesim. Tecendo uma coroa de espinhos, puseram-lha sobre a cabeça e, dobrando o joelho diante dele, o escarneciam: “Salve, ó rei dos Judeus.”', 'que foi coroado de espinhos e escarnecido'],
        ['Jesus carrega a Cruz', 'Mc 15, 21-22', 'Obrigaram um homem que passava, Simão de Cirene, que vinha do campo, pai de Alexandre e de Rufo, a levar a cruz. Conduziram Jesus ao lugar do Gólgota, que quer dizer lugar do Crânio.', 'que carregou a Cruz até o Calvário'],
        ['A Crucifixão e Morte de Jesus', 'Lc 23, 33-46', 'Quando chegaram ao lugar que se chama Calvário, ali o crucificaram a ele e aos ladrões, um à direita e outro à esquerda. Jesus dizia: “Pai, perdoa-lhes, porque não sabem o que fazem.” O povo e os soldados escarneciam dele. Um dos ladrões insultava-o; o outro pediu: “Senhor, lembra-te de mim, quando entrares no teu reino.” Jesus disse-lhe: “Em verdade te digo: Hoje estarás comigo no paraíso.” Era quase a hora sexta, e toda a terra ficou coberta de trevas até à hora nona. Jesus, exclamando em alta voz, disse: “Pai, nas tuas mãos encomendo o meu espírito.” Dizendo isto, expirou.', 'que morreu na Cruz para nos salvar']
      ]
    },
    gloriosos: {
      name: 'Mistérios Gloriosos', days: 'quarta-feira e domingo',
      mysteries: [
        ['A Ressurreição de Jesus', 'Lc 24, 1-6', 'No primeiro dia da semana, foram muito cedo ao sepulcro, levando os aromas que tinham preparado. Encontraram revolvida a pedra e, entrando, não encontraram o corpo do Senhor Jesus. Apareceram junto delas dois homens com vestidos resplandecentes. Estando elas medrosas, disseram-lhes: “Porque buscais entre os mortos o que está vivo? Ele não está aqui, ressuscitou.”', 'que ressuscitou dos mortos'],
        ['A Ascensão de Jesus ao Céu', 'Mc 16, 19', 'O Senhor, depois que assim lhes falou, elevou-se ao céu, e foi sentar-se à direita de Deus.', 'que subiu ao Céu'],
        ['A Vinda do Espírito Santo', 'At 2, 1-4', 'Quando se completaram os dias do Pentecostes, estavam todos juntos no mesmo lugar. De repente, veio do céu um estrondo, como de vento impetuoso, que encheu toda a casa. Apareceram-lhes repartidas umas como línguas de fogo, das quais pousou uma sobre cada um deles. Ficaram todos cheios do Espírito Santo.', 'que enviou o Espírito Santo aos Apóstolos'],
        ['A Assunção de Maria', 'Lc 1, 48-49', '“De hoje em diante, todas as gerações me chamarão bem-aventurada. Porque o Todo-poderoso fez em mim grandes coisas, o seu nome é santo.”', 'que recebeu Maria na glória do Céu'],
        ['A Coroação de Maria no Céu', 'Ap 12, 1', 'Depois apareceu no céu um grande sinal: uma Mulher vestida de sol, com a lua debaixo de seus pés, e uma coroa de doze estrelas sobre a sua cabeça.', 'que coroou Maria Rainha do Céu']
      ]
    }
  };

  const weekdayGroups = ['gloriosos', 'gozosos', 'dolorosos', 'gloriosos', 'luminosos', 'dolorosos', 'gozosos'];
  const weekdayNames = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
  const today = new Date();
  const todayGroup = weekdayGroups[today.getDay()];
  const select = document.getElementById('mystery-select');
  const tabs = [...document.querySelectorAll('.mystery-tabs [data-group]')];
  const list = document.getElementById('mystery-list');
  const dayNote = document.getElementById('mystery-day');
  let steps = [];
  let stepIndex = 0;

  select.value = todayGroup;
  document.getElementById('today-mystery').textContent = `Hoje, ${weekdayNames[today.getDay()]}: ${groups[todayGroup].name}`;

  function renderMysteries(groupKey) {
    const group = groups[groupKey];
    tabs.forEach((tab) => {
      const selected = tab.dataset.group === groupKey;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
    });
    list.setAttribute('aria-labelledby', `tab-${groupKey}`);
    dayNote.innerHTML = `<i class="fa-regular fa-calendar" aria-hidden="true"></i>Reza-se habitualmente às ${group.days}.`;
    list.innerHTML = group.mysteries.map(([title, citation, passage, clause], index) => `
      <article class="mystery-card bgs">
        <div class="mystery-card-top"><span class="mystery-number">${index + 1}º mistério</span><h3>${title}</h3></div>
        <p class="scripture-citation">${citation}</p>
        <blockquote>${passage}</blockquote>
        <p class="mystery-clause-label">Cláusula para a Ave-Maria</p>
        <p class="mystery-clause">Jesus, ${clause}.</p>
        <p class="prayer-sequence"><strong>Depois da leitura:</strong> faça uma breve pausa; reze 1x Pai-Nosso, 10x Ave-Marias e 1x Glória ao Pai. Se ativar a cláusula, diga-a após “Jesus” em cada Ave-Maria. A invocação de Fátima é opcional.</p>
      </article>`).join('');
  }

  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => renderMysteries(tab.dataset.group));
    tab.addEventListener('keydown', (event) => {
      if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
      event.preventDefault();
      const direction = event.key === 'ArrowRight' ? 1 : -1;
      const next = tabs[(index + direction + tabs.length) % tabs.length];
      next.focus();
      next.click();
    });
  });
  renderMysteries(todayGroup);

  const guidedCard = document.getElementById('guided-card');
  const guideSetup = document.getElementById('guide-setup');
  const completeMessage = document.getElementById('guide-complete');
  const progress = document.querySelector('.progress-track');

  function makeSteps(groupKey, includeInvocation, includeClause) {
    const group = groups[groupKey];
    const result = [
      { category: 'Abertura', title: 'Sinal da Cruz', text: prayers.sinal },
      { category: 'Abertura', title: 'Creio', text: prayers.credo },
      { category: 'Abertura', title: 'Pai-Nosso', text: prayers.pai }
    ];
    for (let i = 0; i < 3; i += 1) result.push({ category: 'Abertura', title: `Ave-Maria ${i + 1} de 3`, text: prayers.ave, instruction: 'Reze pelas virtudes da fé, da esperança e da caridade.' });
    result.push({ category: 'Abertura', title: 'Glória ao Pai', text: prayers.gloria });

    group.mysteries.forEach(([title, reference, passage, clause], index) => {
      const sequence = `Depois da leitura, faça uma breve pausa; reze 1x Pai-Nosso, 10x Ave-Marias${includeClause ? ', inserindo a cláusula após “Jesus”' : ''} e 1x Glória ao Pai.${includeInvocation ? ' Reze também a invocação de Fátima.' : ' A invocação de Fátima é opcional.'}`;
      result.push({ category: `${index + 1}ª dezena`, kicker: `${index + 1}º mistério de ${group.name.replace('Mistérios ', '')}`, title, clause: `Jesus, ${clause}.`, reference, scripture: passage, instruction: sequence, text: '' });
      result.push({ category: `${index + 1}ª dezena`, kicker: title, title: 'Pai-Nosso', text: prayers.pai });
      const hailPrayer = includeClause ? prayers.ave.replace('Jesus.', `Jesus, ${clause}.`) : prayers.ave;
      for (let hail = 0; hail < 10; hail += 1) result.push({ category: `${index + 1}ª dezena`, kicker: title, title: `Ave-Maria ${hail + 1} de 10`, text: hailPrayer });
      result.push({ category: `${index + 1}ª dezena`, kicker: title, title: 'Glória ao Pai', text: prayers.gloria });
      if (includeInvocation) result.push({ category: `${index + 1}ª dezena`, kicker: 'Invocação opcional', title: 'Oração de Fátima', text: prayers.fatima });
    });
    result.push({ category: 'Encerramento', title: 'Salve-Rainha', text: prayers.salve });
    return result;
  }

  function renderStep() {
    const step = steps[stepIndex];
    const percent = Math.round(((stepIndex + 1) / steps.length) * 100);
    document.querySelector('.prayer-step').scrollTop = 0;
    document.getElementById('step-count').textContent = `Etapa ${stepIndex + 1} de ${steps.length}`;
    document.getElementById('step-category').textContent = step.category;
    document.getElementById('step-kicker').textContent = step.kicker || '';
    document.getElementById('step-title').textContent = step.title;
    document.getElementById('step-text').textContent = step.text;
    const clauseLabel = document.getElementById('step-clause-label');
    const clause = document.getElementById('step-clause');
    const reference = document.getElementById('step-reference');
    const scripture = document.getElementById('step-scripture');
    const instruction = document.getElementById('step-instruction');
    clauseLabel.hidden = !step.clause;
    clause.hidden = !step.clause;
    clause.textContent = step.clause || '';
    reference.hidden = !step.reference;
    reference.textContent = step.reference || '';
    scripture.hidden = !step.scripture;
    scripture.textContent = step.scripture || '';
    instruction.hidden = !step.instruction;
    instruction.textContent = step.instruction || '';
    document.getElementById('previous-step').disabled = stepIndex === 0;
    document.getElementById('next-step').innerHTML = stepIndex === steps.length - 1
      ? 'Concluir <i class="fa-solid fa-check" aria-hidden="true"></i>'
      : 'Próxima oração <i class="fa-solid fa-arrow-right" aria-hidden="true"></i>';
    progress.setAttribute('aria-valuenow', String(percent));
    document.getElementById('progress-fill').style.width = `${percent}%`;
  }

  function startPrayer() {
    steps = makeSteps(select.value, document.getElementById('include-invocation').checked, document.getElementById('include-clause').checked);
    stepIndex = 0;
    guideSetup.hidden = true;
    guidedCard.hidden = false;
    completeMessage.hidden = true;
    renderStep();
    guidedCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  document.getElementById('start-prayer').addEventListener('click', startPrayer);
  document.getElementById('previous-step').addEventListener('click', () => {
    if (stepIndex > 0) { stepIndex -= 1; completeMessage.hidden = true; renderStep(); }
  });
  document.getElementById('next-step').addEventListener('click', () => {
    if (stepIndex < steps.length - 1) { stepIndex += 1; renderStep(); return; }
    guidedCard.hidden = true;
    completeMessage.hidden = false;
  });
  document.getElementById('restart-prayer').addEventListener('click', startPrayer);
  document.getElementById('pray-again').addEventListener('click', startPrayer);
  document.getElementById('exit-prayer').addEventListener('click', () => {
    guidedCard.hidden = true;
    completeMessage.hidden = true;
    guideSetup.hidden = false;
    guideSetup.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
})();
