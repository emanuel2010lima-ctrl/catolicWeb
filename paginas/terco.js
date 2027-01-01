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
    pt: {
      sinal: `Em nome do Pai,\ne do Filho,\ne do Espírito Santo.\n\nAmém.`,
      credo: `Creio em Deus Pai todo-poderoso,\ncriador do céu e da terra.\nE em Jesus Cristo, seu único Filho, nosso Senhor,\nque foi concebido pelo poder do Espírito Santo;\nnasceu da Virgem Maria,\npadeceu sob Pôncio Pilatos,\nfoi crucificado, morto e sepultado;\ndesceu à mansão dos mortos;\nressuscitou ao terceiro dia;\nsubiu aos céus,\nestá sentado à direita de Deus Pai todo-poderoso,\nde onde há de vir a julgar os vivos e os mortos.\n\nCreio no Espírito Santo,\nna santa Igreja Católica,\nna comunhão dos santos,\nna remissão dos pecados,\nna ressurreição da carne\ne na vida eterna.\n\nAmém.`,
      pai: `Pai nosso que estais nos céus,\nsantificado seja o vosso nome;\nvenha a nós o vosso Reino;\nseja feita a vossa vontade,\nassim na terra como no céu.\nO pão nosso de cada dia nos dai hoje;\nperdoai-nos as nossas ofensas,\nassim como nós perdoamos a quem nos tem ofendido;\ne não nos deixeis cair em tentação,\nmas livrai-nos do mal.\n\nAmém.`,
      ave: `Ave, Maria, cheia de graça,\no Senhor é convosco.\nBendita sois vós entre as mulheres\ne bendito é o fruto do vosso ventre, Jesus.\nSanta Maria, Mãe de Deus,\nrogai por nós, pecadores,\nagora e na hora de nossa morte.\n\nAmém.`,
      gloria: `Glória ao Pai,\nao Filho\ne ao Espírito Santo.\nAssim como era no princípio,\nagora e sempre,\npor todos os séculos dos séculos.\n\nAmém.`,
      fatima: `Ó meu Jesus, perdoai-nos e livrai-nos do fogo do inferno;\nlevai as almas todas para o Céu,\nprincipalmente as que mais precisarem.`,
      salve: `Salve, Rainha, Mãe de misericórdia,\nvida, doçura e esperança nossa, salve!\nA vós bradamos,\nos degredados filhos de Eva.\nA vós suspiramos, gemendo e chorando\nneste vale de lágrimas.\nEia, pois, advogada nossa,\nesses vossos olhos misericordiosos a nós volvei.\nE depois deste desterro,\nmostrai-nos Jesus,\nbendito fruto do vosso ventre.\nÓ clemente, ó piedosa,\nó doce sempre Virgem Maria.\n\nAmém.\n\nRogai por nós, santa Mãe de Deus,\npara que sejamos dignos das promessas de Cristo.`
    },
    la: {
      sinal: `In nomine Patris,\net Filii,\net Spiritus Sancti.\n\nAmen.`,
      credo: `Credo in Deum, Patrem omnipotentem,\nCreatorem caeli et terrae.\nEt in Iesum Christum, Filium eius unicum, Dominum nostrum,\nqui conceptus est de Spiritu Sancto,\nnatus ex Maria Virgine,\npassus sub Pontio Pilato,\ncrucifixus, mortuus et sepultus,\ndescendit ad inferos,\ntertia die resurrexit a mortuis,\nascendit ad caelos,\nsedet ad dexteram Dei Patris omnipotentis,\ninde venturus est iudicare vivos et mortuos.\n\nCredo in Spiritum Sanctum,\nsanctam Ecclesiam catholicam,\nsanctorum communionem,\nremissionem peccatorum,\ncarnis resurrectionem,\nvitam aeternam.\n\nAmen.`,
      pai: `Pater noster, qui es in caelis,\nsanctificetur nomen tuum;\nadveniat regnum tuum;\nfiat voluntas tua,\nsicut in caelo et in terra.\nPanem nostrum quotidianum da nobis hodie;\net dimitte nobis debita nostra,\nsicut et nos dimittimus debitoribus nostris;\net ne nos inducas in tentationem,\nsed libera nos a malo.\n\nAmen.`,
      ave: `Ave, Maria, gratia plena,\nDominus tecum.\nBenedicta tu in mulieribus,\net benedictus fructus ventris tui, Iesus.\nSancta Maria, Mater Dei,\nora pro nobis peccatoribus,\nnunc et in hora mortis nostrae.\n\nAmen.`,
      gloria: `Gloria Patri,\net Filio,\net Spiritui Sancto.\nSicut erat in principio,\net nunc, et semper,\net in saecula saeculorum.\n\nAmen.`,
      fatima: `Domine Iesu, dimitte nobis debita nostra,\nlibera nos ab igne inferni,\nperduc in caelum omnes animas,\npraesertim eas, quae misericordiae tuae maxime indigent.`,
      salve: `Salve, Regina, mater misericordiae,\nvita, dulcedo et spes nostra, salve.\nAd te clamamus, exsules filii Evae.\nAd te suspiramus, gementes et flentes\nin hac lacrimarum valle.\nEia ergo, advocata nostra,\nillos tuos misericordes oculos ad nos converte.\nEt Iesum, benedictum fructum ventris tui,\nnobis, post hoc exsilium, ostende.\nO clemens, o pia, o dulcis Virgo Maria.\n\nOra pro nobis, sancta Dei Genetrix,\nut digni efficiamur promissionibus Christi.\n\nAmen.`
    }
  };

  const groups = {
    gozosos: {
      name: 'Mistérios Gozosos', nameLatin: 'Mysteria Gaudiosa', shortLatin: 'Gaudiosum',
      days: 'segunda-feira e sábado', daysLatin: 'feria secunda et sabbato',
      mysteries: [
        ['A Anunciação do Anjo a Maria', 'Lc 1, 26-27', 'Estando Isabel no sexto mês, foi enviado por Deus o anjo Gabriel a uma cidade da Galileia, chamada Nazaré, a uma virgem desposada com um varão, chamado José, da casa de David; o nome da virgem era Maria.', 'que o Anjo Gabriel anunciou a Maria'],
        ['A Visitação de Maria a Isabel', 'Lc 1, 39-42', 'Naqueles dias, levantando-se Maria, foi com pressa às montanhas, a uma cidade de Judá. Entrou em casa de Zacarias, e saudou Isabel. Apenas Isabel ouviu a saudação de Maria, o menino saltou no seu ventre, e Isabel ficou cheia do Espírito Santo; e exclamou em alta voz: “Bendita és tu entre todas as mulheres, e bendito é o fruto do teu ventre.”', 'que Maria levou a Isabel'],
        ['O Nascimento de Jesus', 'Lc 2, 1-7', 'Naqueles dias, saiu um édito de César Augusto, prescrevendo o recenseamento de todo o mundo. José foi também da Galileia, da cidade de Nazaré, à Judeia, à cidade de David, que se chamava Belém, para se recensear juntamente com Maria, sua esposa, que estava grávida. Estando ali, completaram-se os dias em que devia dar à luz, e deu à luz o seu filho primogénito, e o reclinou numa manjedoura, porque não havia lugar para eles na estalagem.', 'que nasceu em Belém'],
        ['A Apresentação do Menino Jesus no Templo', 'Lc 2, 21-24', 'Depois que se completaram os oito dias para ser circuncidado o Menino, foi-lhe posto o nome de Jesus. Levaram-no a Jerusalém para o apresentar ao Senhor, segundo o que está escrito na lei: “Todo o varão primogénito será consagrado ao Senhor”; e ofereceram em sacrifício um par de rolas ou dois pombinhos.', 'que Maria e José apresentaram no Templo'],
        ['O Encontro do Menino Jesus no Templo', 'Lc 2, 41-47', 'Seus pais iam todos os anos a Jerusalém, pela festa da Páscoa. Quando chegou aos doze anos, indo eles a Jerusalém segundo o costume, ficou o Menino Jesus em Jerusalém, sem que seus pais o advertissem. Não o encontrando, voltaram a Jerusalém em busca dele. Três dias depois, encontraram-no no templo sentado no meio dos doutores, ouvindo-os e interrogando-os. Todos os que ouviam estavam maravilhados da sua sabedoria e das suas respostas.', 'que Maria e José encontraram no Templo']
      ]
    },
    luminosos: {
      name: 'Mistérios Luminosos', nameLatin: 'Mysteria Luminosa', shortLatin: 'Luminosum',
      days: 'quinta-feira', daysLatin: 'feria quinta',
      mysteries: [
        ['O Batismo de Jesus no Jordão', 'Mt 3, 16-17', 'Logo que foi baptizado, Jesus saiu da água. E eis que se abriram os céus, e viu o Espírito de Deus descer como pomba, e vir sobre ele. E eis uma voz do céu: “Este é o meu Filho amado.”', 'que foi batizado no Jordão'],
        ['A Revelação de Jesus nas Bodas de Caná', 'Jo 2, 1-5', 'Três dias depois, celebraram-se umas bodas em Caná da Galileia, e encontrava-se lá a Mãe de Jesus. Foi também convidado Jesus com seus discípulos. Faltando o vinho, a Mãe de Jesus disse-lhe: “Não têm vinho.” Disse sua Mãe aos que serviam: “Fazei tudo o que ele vos disser.”', 'que se revelou nas bodas de Caná'],
        ['O Anúncio do Reino de Deus', 'Mc 1, 15', '“Está completo o tempo e aproxima-se o reino de Deus; fazei penitência, crede no Evangelho.”', 'que anunciou o Reino e chamou à conversão'],
        ['A Transfiguração de Jesus', 'Mt 17, 1-2', 'Seis dias depois, tomou Jesus consigo Pedro, Tiago e João, seu irmão, e levou-os aparte a um alto monte, e transfigurou-se diante deles. O seu rosto ficou refulgente como o sol, e as suas vestiduras tornaram-se luminosas de brancas que estavam.', 'que se transfigurou no monte'],
        ['A Instituição da Eucaristia', 'Mt 26, 26', 'Enquanto comiam, Jesus tomou pão, o benzeu, e o partiu, e deu-o a seus discípulos, dizendo: “Tomai e comei, isto é o meu corpo.”', 'que se deu a nós na Eucaristia']
      ]
    },
    dolorosos: {
      name: 'Mistérios Dolorosos', nameLatin: 'Mysteria Dolorosa', shortLatin: 'Dolorosum',
      days: 'terça-feira e sexta-feira', daysLatin: 'feria tertia et sexta',
      mysteries: [
        ['A Agonia de Jesus no Horto', 'Mt 26, 38-39', '“A minha alma está numa tristeza mortal; ficai aqui e vigiai comigo.” Adiantando-se um pouco, prostrou-se com o rosto em terra: “Meu Pai, se é possível, passe de mim este cálice! Todavia não se faça como eu quero, mas sim como tu queres.”', 'que aceitou a vontade do Pai no Horto'],
        ['A Flagelação de Jesus', 'Mt 27, 26', 'Então soltou-lhes Barrabás. Quanto a Jesus, depois de o ter mandado flagelar, entregou-o para ser crucificado.', 'que foi flagelado por nossos pecados'],
        ['A Coroação de Espinhos', 'Mt 27, 27-29', 'Os soldados do governador conduziram Jesus ao Pretório e juntaram em volta dele toda a coorte. Depois de o despirem, lançaram sobre ele um manto carmesim. Tecendo uma coroa de espinhos, puseram-lha sobre a cabeça e, dobrando o joelho diante dele, o escarneciam: “Salve, ó rei dos Judeus.”', 'que foi coroado de espinhos e escarnecido'],
        ['Jesus carrega a Cruz', 'Mc 15, 21-22', 'Obrigaram um homem que passava, Simão de Cirene, que vinha do campo, pai de Alexandre e de Rufo, a levar a cruz. Conduziram Jesus ao lugar do Gólgota, que quer dizer lugar do Crânio.', 'que carregou a Cruz até o Calvário'],
        ['A Crucifixão e Morte de Jesus', 'Lc 23, 33-46', 'Quando chegaram ao lugar que se chama Calvário, ali o crucificaram a ele e aos ladrões, um à direita e outro à esquerda. Jesus dizia: “Pai, perdoa-lhes, porque não sabem o que fazem.” O povo e os soldados escarneciam dele. Um dos ladrões insultava-o; o outro pediu: “Senhor, lembra-te de mim, quando entrares no teu reino.” Jesus disse-lhe: “Em verdade te digo: Hoje estarás comigo no paraíso.” Era quase a hora sexta, e toda a terra ficou coberta de trevas até à hora nona. Jesus, exclamando em alta voz, disse: “Pai, nas tuas mãos encomendo o meu espírito.” Dizendo isto, expirou.', 'que morreu na Cruz para nos salvar']
      ]
    },
    gloriosos: {
      name: 'Mistérios Gloriosos', nameLatin: 'Mysteria Gloriosa', shortLatin: 'Gloriosum',
      days: 'quarta-feira e domingo', daysLatin: 'feria quarta et dominica',
      mysteries: [
        ['A Ressurreição de Jesus', 'Lc 24, 1-6', 'No primeiro dia da semana, foram muito cedo ao sepulcro, levando os aromas que tinham preparado. Encontraram revolvida a pedra e, entrando, não encontraram o corpo do Senhor Jesus. Apareceram junto delas dois homens com vestidos resplandecentes. Estando elas medrosas, disseram-lhes: “Porque buscais entre os mortos o que está vivo? Ele não está aqui, ressuscitou.”', 'que ressuscitou dos mortos'],
        ['A Ascensão de Jesus ao Céu', 'Mc 16, 19', 'O Senhor, depois que assim lhes falou, elevou-se ao céu, e foi sentar-se à direita de Deus.', 'que subiu ao Céu'],
        ['A Vinda do Espírito Santo', 'At 2, 1-4', 'Quando se completaram os dias do Pentecostes, estavam todos juntos no mesmo lugar. De repente, veio do céu um estrondo, como de vento impetuoso, que encheu toda a casa. Apareceram-lhes repartidas umas como línguas de fogo, das quais pousou uma sobre cada um deles. Ficaram todos cheios do Espírito Santo.', 'que enviou o Espírito Santo aos Apóstolos'],
        ['A Assunção de Maria', 'Lc 1, 48-49', '“De hoje em diante, todas as gerações me chamarão bem-aventurada. Porque o Todo-poderoso fez em mim grandes coisas, o seu nome é santo.”', 'que recebeu Maria na glória do Céu'],
        ['A Coroação de Maria no Céu', 'Ap 12, 1', 'Depois apareceu no céu um grande sinal: uma Mulher vestida de sol, com a lua debaixo de seus pés, e uma coroa de doze estrelas sobre a sua cabeça.', 'que coroou Maria Rainha do Céu']
      ]
    }
  };

  const latinMysteries = {
    gozosos: [
      ['Annuntiatio Domini ad Mariam', `In mense autem sexto missus est angelus Gabriel a Deo in civitatem Galilaeae, cui nomen Nazareth, ad virginem desponsatam viro, cui nomen erat Ioseph de domo David, et nomen virginis Maria.`, 'quem Gabriel angelus Mariae nuntiavit'],
      ['Visitatio Mariae ad Elisabeth', `Exsurgens autem Maria in diebus illis abiit in montana cum festinatione in civitatem Iudae, et intravit in domum Zachariae et salutavit Elisabeth. Et factum est, ut audivit salutationem Mariae Elisabeth, exsultavit infans in utero eius, et repleta est Spiritu Sancto Elisabeth, et exclamavit voce magna et dixit: “Benedicta tu inter mulieres, et benedictus fructus ventris tui.”`, 'quam Maria ad Elisabeth portavit'],
      ['Nativitas Domini', `Factum est autem, in diebus illis exiit edictum a Caesare Augusto, ut describeretur universus orbis. Haec descriptio prima facta est praeside Syriae Quirino. Et ibant omnes, ut profiterentur, singuli in suam civitatem. Ascendit autem et Ioseph a Galilaea de civitate Nazareth in Iudaeam in civitatem David, quae vocatur Bethlehem, eo quod esset de domo et familia David, ut profiteretur cum Maria desponsata sibi, uxore praegnante. Factum est autem, cum essent ibi, impleti sunt dies, ut pareret, et peperit filium suum primogenitum; et pannis eum involvit et reclinavit eum in praesepio, quia non erat eis locus in deversorio.`, 'qui in Bethlehem natus est'],
      ['Praesentatio Iesu in templo', `Et postquam consummati sunt dies octo, ut circumcideretur, vocatum est nomen eius Iesus. Et postquam impleti sunt dies purgationis eorum secundum legem Moysis, tulerunt illum in Ierusalem, ut sisterent Domino, sicut scriptum est in lege Domini: “Omne masculinum adaperiens vulvam sanctum Domino vocabitur”, et ut darent hostiam secundum quod dictum est in lege Domini: par turturum aut duos pullos columbarum.`, 'quem Maria et Ioseph in templo praesentaverunt'],
      ['Inventio Iesu in templo', `Et ibant parentes eius per omnes annos in Ierusalem in die festo Paschae. Et cum factus esset annorum duodecim, ascendentibus illis secundum consuetudinem diei festi, consummatisque diebus, cum redirent, remansit puer Iesus in Ierusalem, et non cognoverunt parentes eius. Existimantes autem illum esse in comitatu, venerunt iter diei et requirebant eum inter cognatos et notos; et non invenientes regressi sunt in Ierusalem requirentes eum. Et factum est, post triduum invenerunt illum in templo sedentem in medio doctorum, audientem illos et interrogantem eos; stupebant autem omnes, qui eum audiebant, super prudentia et responsis eius.`, 'quem Maria et Ioseph in templo invenerunt']
    ],
    luminosos: [
      ['Baptismus Iesu in Iordane', `Baptizatus autem Iesus, confestim ascendit de aqua; et ecce aperti sunt ei caeli, et vidit Spiritum Dei descendentem sicut columbam et venientem super se. Et ecce vox de caelis dicens: “Hic est Filius meus dilectus, in quo mihi complacui.”`, 'qui in Iordane baptizatus est'],
      ['Revelatio Iesu nuptiis Canae', `Et die tertio nuptiae factae sunt in Cana Galilaeae, et erat mater Iesu ibi; vocatus est autem et Iesus et discipuli eius ad nuptias. Et deficiente vino, dicit mater Iesu ad eum: “Vinum non habent.” Et dicit ei Iesus: “Quid mihi et tibi, mulier? Nondum venit hora mea.” Dicit mater eius ministris: “Quodcumque dixerit vobis, facite.”`, 'qui nuptiis Canae se manifestavit'],
      ['Proclamatio Regni Dei', `Impletum est tempus, et appropinquavit regnum Dei; paenitemini et credite evangelio.`, 'qui Regnum annuntiavit et ad conversionem vocavit'],
      ['Transfiguratio Domini', `Et post dies sex assumit Iesus Petrum et Iacobum et Ioannem fratrem eius et ducit illos in montem excelsum seorsum. Et transfiguratus est ante eos; et resplenduit facies eius sicut sol, vestimenta autem eius facta sunt alba sicut lux.`, 'qui in monte transfiguratus est'],
      ['Institutio Eucharistiae', `Cenantibus autem eis, accepit Iesus panem et benedixit ac fregit deditque discipulis et ait: “Accipite, comedite: hoc est corpus meum.”`, 'qui nobis in Eucharistia se dedit']
    ],
    dolorosos: [
      ['Agonia Iesu in horto', `Tunc dicit illis: “Tristis est anima mea usque ad mortem; sustinete hic et vigilate mecum.” Et progressus pusillum, procidit in faciem suam orans et dicens: “Pater mi, si possibile est, transeat a me calix iste; verumtamen non sicut ego volo, sed sicut tu.”`, 'qui voluntatem Patris in horto accepit'],
      ['Flagellatio Domini', `Tunc dimisit illis Barabbam; Iesum autem flagellatum tradidit, ut crucifigeretur.`, 'qui pro peccatis nostris flagellatus est'],
      ['Coronatio spinea', `Tunc milites praesidis suscipientes Iesum in praetorio congregaverunt ad eum universam cohortem. Et exuentes eum, clamydem coccineam circumdederunt ei et plectentes coronam de spinis posuerunt super caput eius et arundinem in dextera eius et, genu flexo ante eum, illudebant ei dicentes: “Ave, rex Iudaeorum!” Et exspuentes in eum acceperunt arundinem et percutiebant caput eius.`, 'qui spinis coronatus et illusus est'],
      ['Baiulatio crucis', `Et angariant praetereuntem quempiam Simonem Cyrenaeum venientem de villa, patrem Alexandri et Rufi, ut tolleret crucem eius. Et perducunt illum in Golgotha locum, quod est interpretatum Calvariae locus.`, 'qui crucem ad Calvariae locum portavit'],
      ['Crucifixio et mors Domini', `Et postquam venerunt in locum, qui vocatur Calvariae, ibi crucifixerunt eum et latrones, unum a dextris et alterum a sinistris. Iesus autem dicebat: “Pater, dimitte illis, non enim sciunt quid faciunt.” Dividentes vero vestimenta eius miserunt sortes. Et stabat populus exspectans. Et deridebant illum et principes dicentes: “Alios salvos fecit; se salvum faciat, si hic est Christus Dei electus!” Illudebant autem ei et milites accedentes, acetum offerentes illi et dicentes: “Si tu es rex Iudaeorum, salvum te fac!” Erat autem et superscriptio super illum: “Hic est rex Iudaeorum.” Unus autem de his, qui pendebant, latronibus blasphemabat eum dicens: “Nonne tu es Christus? Salvum fac temetipsum et nos!” Respondens autem alter increpabat illum dicens: “Neque tu times Deum, quod in eadem damnatione es? Et nos quidem iuste, nam digna factis recipimus! Hic vero nihil mali gessit.” Et dicebat: “Iesu, memento mei, cum veneris in regnum tuum.” Et dixit illi: “Amen dico tibi: Hodie mecum eris in paradiso.” Et erat iam fere hora sexta, et tenebrae factae sunt in universa terra usque in horam nonam, et obscuratus est sol, et velum templi scissum est medium. Et clamans voce magna Iesus ait: “Pater, in manus tuas commendo spiritum meum”; et haec dicens exspiravit.`, 'qui in cruce pro nostra salute mortuus est']
    ],
    gloriosos: [
      ['Resurrectio Domini', `Prima autem sabbatorum, valde diluculo venerunt ad monumentum portantes, quae paraverant, aromata. Et invenerunt lapidem revolutum a monumento; et ingressae non invenerunt corpus Domini Iesu. Et factum est, dum mente haesitarent de isto, ecce duo viri steterunt secus illas in veste fulgenti. Cum timerent autem et declinarent vultum in terram, dixerunt ad illas: “Quid quaeritis viventem cum mortuis? Non est hic, sed surrexit.”`, 'qui a mortuis resurrexit'],
      ['Ascensio Domini', `Et Dominus quidem Iesus, postquam locutus est eis, assumptus est in caelum et sedit a dextris Dei.`, 'qui in caelum ascendit'],
      ['Descensio Spiritus Sancti', `Et cum compleretur dies Pentecostes, erant omnes pariter in eodem loco. Et factus est repente de caelo sonus tamquam advenientis spiritus vehementis et replevit totam domum, ubi erant sedentes. Et apparuerunt illis dispertitae linguae tamquam ignis, seditque supra singulos eorum; et repleti sunt omnes Spiritu Sancto.`, 'qui Spiritum Sanctum Apostolis misit'],
      ['Assumptio Mariae', `Ecce enim ex hoc beatam me dicent omnes generationes, quia fecit mihi magna, qui potens est, et sanctum nomen eius.`, 'qui Mariam in gloriam caeli accepit'],
      ['Coronatio Mariae in caelo', `Et signum magnum apparuit in caelo: mulier amicta sole, et luna sub pedibus eius, et super caput eius corona stellarum duodecim.`, 'qui Mariam Reginam caeli coronavit']
    ]
  };

  const weekdayGroups = ['gloriosos', 'gozosos', 'dolorosos', 'gloriosos', 'luminosos', 'dolorosos', 'gozosos'];
  const weekdayNames = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
  const today = new Date();
  const todayGroup = weekdayGroups[today.getDay()];
  const select = document.getElementById('mystery-select');
  const tabs = [...document.querySelectorAll('.mystery-tabs [data-group]')];
  const list = document.getElementById('mystery-list');
  const dayNote = document.getElementById('mystery-day');
  const closingText = document.getElementById('closing-text');
  const closingTextPt = closingText.textContent;
  const languageButtons = [...document.querySelectorAll('[data-language]')];
  const guidedCard = document.getElementById('guided-card');
  const guideSetup = document.getElementById('guide-setup');
  const completeMessage = document.getElementById('guide-complete');
  const progress = document.querySelector('.progress-track');
  let steps = [];
  let stepIndex = 0;
  let language = 'pt';

  select.value = todayGroup;

  function latinCitation(citation) {
    return citation.replace(/^(Jo|At|Ap)\b/, (book) => ({ Jo: 'Io', At: 'Act', Ap: 'Apc' }[book]));
  }

  function renderTodayMystery() {
    const group = groups[todayGroup];
    const daysLatin = ['Dominica', 'Feria secunda', 'Feria tertia', 'Feria quarta', 'Feria quinta', 'Feria sexta', 'Sabbatum'];
    const day = language === 'la' ? daysLatin[today.getDay()] : weekdayNames[today.getDay()];
    const prefix = language === 'la' ? 'Hodie' : 'Hoje';
    const groupName = language === 'la' ? group.nameLatin : group.name;
    document.getElementById('today-mystery').textContent = `${prefix}, ${day}: ${groupName}`;
  }

  function renderMysteries(groupKey) {
    const group = groups[groupKey];
    tabs.forEach((tab) => {
      const selected = tab.dataset.group === groupKey;
      tab.textContent = language === 'la' ? tab.dataset.la : tab.dataset.pt;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
    });
    document.querySelector('.mystery-tabs').setAttribute('aria-label', language === 'la' ? 'Mysteria Rosarii' : 'Grupos de mistérios');
    select.querySelectorAll('option').forEach((option) => {
      option.textContent = option.dataset[language];
    });
    list.setAttribute('aria-labelledby', `tab-${groupKey}`);
    dayNote.innerHTML = language === 'la'
      ? `<i class="fa-regular fa-calendar" aria-hidden="true"></i>Haec mysteria ${group.daysLatin} recitantur.`
      : `<i class="fa-regular fa-calendar" aria-hidden="true"></i>Reza-se habitualmente às ${group.days}.`;
    list.innerHTML = group.mysteries.map(([title, citation, passage, clause], index) => {
      const latinMystery = latinMysteries[groupKey][index];
      const displayTitle = language === 'la' ? latinMystery[0] : title;
      const displayCitation = language === 'la' ? latinCitation(citation) : citation;
      const displayPassage = language === 'la' ? latinMystery[1] : passage;
      const displayClause = language === 'la' ? latinMystery[2] : clause;
      const sequence = language === 'la'
        ? '<strong>Post lectionem:</strong> fac brevem pausam; ora semel Pater noster, decies Ave Maria et semel Gloria Patri. Clausula post “Iesus” in singulis Ave Maria inseri potest. Invocatio Fatimae ad libitum est.'
        : '<strong>Depois da leitura:</strong> faça uma breve pausa; reze 1x Pai-Nosso, 10x Ave-Marias e 1x Glória ao Pai. Se ativar a cláusula, diga-a após “Jesus” em cada Ave-Maria. A invocação de Fátima é opcional.';
      return `
        <article class="mystery-card bgs">
          <div class="mystery-card-top"><span class="mystery-number">${language === 'la' ? `Mysterium ${['I', 'II', 'III', 'IV', 'V'][index]}` : `${index + 1}º mistério`}</span><h3>${displayTitle}</h3></div>
          <p class="scripture-citation">${displayCitation}</p>
          <blockquote>${displayPassage}</blockquote>
          <p class="mystery-clause-label">${language === 'la' ? 'Clausula pro Ave Maria' : 'Cláusula para a Ave-Maria'}</p>
          <p class="mystery-clause">${language === 'la' ? `Iesus, ${displayClause}.` : `Jesus, ${displayClause}.`}</p>
          <p class="prayer-sequence">${sequence}</p>
        </article>`;
    }).join('');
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
  renderTodayMystery();

  function updateLanguage(nextLanguage) {
    language = nextLanguage === 'la' ? 'la' : 'pt';
    languageButtons.forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.language === language));
    });
    renderMysteries(tabs.find((tab) => tab.getAttribute('aria-selected') === 'true')?.dataset.group || todayGroup);
    renderTodayMystery();
    document.getElementById('closing-heading').textContent = language === 'la' ? 'Salve Regina' : 'Salve-Rainha';
    closingText.textContent = language === 'la' ? prayers.la.salve : closingTextPt;
    closingText.setAttribute('lang', language === 'la' ? 'la' : 'pt-BR');
    if (!completeMessage.hidden) {
      completeMessage.querySelector('span').textContent = language === 'la'
        ? 'Mysteria Rosarii peracta sunt. Contemplatio mysteriorum fidem tuam roboret.'
        : 'Terço concluído. Que a contemplação dos mistérios fortaleça sua fé.';
    }
    if (steps.length) renderStep();
  }

  languageButtons.forEach((button) => {
    button.addEventListener('click', () => updateLanguage(button.dataset.language));
  });
  updateLanguage('pt');

  function makeSteps(groupKey, includeInvocation, includeClause) {
    const group = groups[groupKey];
    const pt = prayers.pt;
    const la = prayers.la;
    const result = [
      { category: { pt: 'Abertura', la: 'Initium' }, title: { pt: 'Sinal da Cruz', la: 'Signum Crucis' }, text: { pt: pt.sinal, la: la.sinal } },
      { category: { pt: 'Abertura', la: 'Initium' }, title: { pt: 'Creio', la: 'Symbolum Apostolorum' }, text: { pt: pt.credo, la: la.credo } },
      { category: { pt: 'Abertura', la: 'Initium' }, title: { pt: 'Pai-Nosso', la: 'Pater noster' }, text: { pt: pt.pai, la: la.pai } }
    ];
    for (let i = 0; i < 3; i += 1) {
      result.push({
        category: { pt: 'Abertura', la: 'Initium' },
        title: { pt: `Ave-Maria ${i + 1} de 3`, la: `Ave Maria ${i + 1} ex 3` },
        text: { pt: pt.ave, la: la.ave },
        instruction: { pt: 'Reze pelas virtudes da fé, da esperança e da caridade.', la: 'Ora pro virtutibus fidei, spei et caritatis.' }
      });
    }
    result.push({ category: { pt: 'Abertura', la: 'Initium' }, title: { pt: 'Glória ao Pai', la: 'Gloria Patri' }, text: { pt: pt.gloria, la: la.gloria } });

    group.mysteries.forEach(([titlePt, reference, passagePt, clausePt], index) => {
      const [titleLa, passageLa, clauseLa] = latinMysteries[groupKey][index];
      const categoryPt = `${index + 1}ª dezena`;
      const categoryLa = `Decas ${['prima', 'secunda', 'tertia', 'quarta', 'quinta'][index]}`;
      const kickerPt = `${index + 1}º mistério de ${group.name.replace('Mistérios ', '')}`;
      const kickerLa = `Mysterium ${['I', 'II', 'III', 'IV', 'V'][index]} ${group.shortLatin}`;
      const sequencePt = `Depois da leitura, faça uma breve pausa; reze 1x Pai-Nosso, 10x Ave-Marias${includeClause ? ', inserindo a cláusula após “Jesus”' : ''} e 1x Glória ao Pai.${includeInvocation ? ' Reze também a invocação de Fátima.' : ' A invocação de Fátima é opcional.'}`;
      const sequenceLa = `Post lectionem brevem pausam fac; ora semel Pater noster, decies Ave Maria${includeClause ? `, clausulam post “Iesus” inserens` : ''} et semel Gloria Patri.${includeInvocation ? ' Etiam invocationem Fatimae ora.' : ' Invocatio Fatimae ad libitum est.'}`;
      const clausePtFull = `Jesus, ${clausePt}.`;
      const clauseLaFull = `Iesus, ${clauseLa}.`;
      result.push({
        category: { pt: categoryPt, la: categoryLa },
        kicker: { pt: kickerPt, la: kickerLa },
        title: { pt: titlePt, la: titleLa },
        clause: { pt: clausePtFull, la: clauseLaFull },
        reference: { pt: reference, la: latinCitation(reference) },
        scripture: { pt: passagePt, la: passageLa },
        instruction: { pt: sequencePt, la: sequenceLa },
        text: { pt: '', la: '' }
      });
      result.push({ category: { pt: categoryPt, la: categoryLa }, kicker: { pt: titlePt, la: titleLa }, title: { pt: 'Pai-Nosso', la: 'Pater noster' }, text: { pt: pt.pai, la: la.pai } });
      const hailPrayerPt = includeClause ? pt.ave.replace('Jesus.', `Jesus, ${clausePt}.`) : pt.ave;
      const hailPrayerLa = includeClause ? la.ave.replace('Iesus.', `Iesus, ${clauseLa}.`) : la.ave;
      for (let hail = 0; hail < 10; hail += 1) {
        result.push({
          category: { pt: categoryPt, la: categoryLa },
          kicker: { pt: titlePt, la: titleLa },
          title: { pt: `Ave-Maria ${hail + 1} de 10`, la: `Ave Maria ${hail + 1} ex 10` },
          text: { pt: hailPrayerPt, la: hailPrayerLa }
        });
      }
      result.push({ category: { pt: categoryPt, la: categoryLa }, kicker: { pt: titlePt, la: titleLa }, title: { pt: 'Glória ao Pai', la: 'Gloria Patri' }, text: { pt: pt.gloria, la: la.gloria } });
      if (includeInvocation) {
        result.push({
          category: { pt: categoryPt, la: categoryLa },
          kicker: { pt: 'Invocação opcional', la: 'Invocatio ad libitum' },
          title: { pt: 'Oração de Fátima', la: 'Oratio Fatimae' },
          text: { pt: pt.fatima, la: la.fatima }
        });
      }
    });
    result.push({ category: { pt: 'Encerramento', la: 'Conclusio' }, title: { pt: 'Salve-Rainha', la: 'Salve Regina' }, text: { pt: pt.salve, la: la.salve } });
    return result;
  }

  function renderStep() {
    const step = steps[stepIndex];
    const localized = (value) => typeof value === 'string' ? value : value[language];
    const percent = Math.round(((stepIndex + 1) / steps.length) * 100);
    document.querySelector('.prayer-step').scrollTop = 0;
    document.getElementById('step-count').textContent = language === 'la'
      ? `Gradus ${stepIndex + 1} ex ${steps.length}`
      : `Etapa ${stepIndex + 1} de ${steps.length}`;
    document.querySelector('.prayer-step').setAttribute('aria-label', language === 'la'
      ? 'Orationis textus; utere volumine ad sequendum'
      : 'Texto da oração; use a rolagem para acompanhar');
    document.querySelector('.prayer-step').setAttribute('lang', language === 'la' ? 'la' : 'pt-BR');
    progress.setAttribute('aria-label', language === 'la' ? 'Progressus orationis' : 'Progresso da oração');
    document.getElementById('step-category').textContent = localized(step.category);
    document.getElementById('step-kicker').textContent = localized(step.kicker || '');
    document.getElementById('step-title').textContent = localized(step.title);
    document.getElementById('step-text').textContent = localized(step.text);
    const clauseLabel = document.getElementById('step-clause-label');
    const clause = document.getElementById('step-clause');
    const reference = document.getElementById('step-reference');
    const scripture = document.getElementById('step-scripture');
    const instruction = document.getElementById('step-instruction');
    clauseLabel.hidden = !step.clause;
    clause.hidden = !step.clause;
    clauseLabel.textContent = language === 'la' ? 'Clausula post “Iesus” in Ave Maria inserenda' : 'Cláusula para inserir após “Jesus” nas Ave-Marias';
    clause.textContent = localized(step.clause || '');
    reference.hidden = !step.reference;
    reference.textContent = localized(step.reference || '');
    scripture.hidden = !step.scripture;
    scripture.textContent = localized(step.scripture || '');
    instruction.hidden = !step.instruction;
    instruction.textContent = localized(step.instruction || '');
    document.getElementById('previous-step').disabled = stepIndex === 0;
    document.getElementById('previous-step').innerHTML = `<i class="fa-solid fa-arrow-left" aria-hidden="true"></i> ${language === 'la' ? 'Retro' : 'Voltar'}`;
    document.getElementById('restart-prayer').textContent = language === 'la' ? 'Incipe denuo' : 'Recomeçar';
    document.getElementById('exit-prayer').innerHTML = `<i class="fa-solid fa-xmark" aria-hidden="true"></i> ${language === 'la' ? 'Exire ab oratione' : 'Sair da oração'}`;
    document.getElementById('next-step').innerHTML = stepIndex === steps.length - 1
      ? `${language === 'la' ? 'Concludere' : 'Concluir'} <i class="fa-solid fa-check" aria-hidden="true"></i>`
      : `${language === 'la' ? 'Proxima oratio' : 'Próxima oração'} <i class="fa-solid fa-arrow-right" aria-hidden="true"></i>`;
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
