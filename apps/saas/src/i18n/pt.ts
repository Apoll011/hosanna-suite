// SPDX-License-Identifier: AGPL-3.0-only
import type { Dict } from "./en";
import { products } from "./sections/products.pt";
import { solutions } from "./sections/solutions.pt";

export const pt: Dict = {
  meta: {
    siteTitle: "Hosanna",
    siteDesc:
      "Aplicações ligadas para toda a igreja: música, planeamento, pessoas, projeção e donativos numa só plataforma.",
    homeTitle: "Hosanna | Toda a vida da igreja, ligada",
    homeDesc:
      "A Hosanna reúne música, planeamento de cultos, projeção, comunidade e finanças numa plataforma partilhada para a igreja.",
    solutionsTitle: "Soluções por função | Hosanna",
    solutionsDesc:
      "Descubra as aplicações Hosanna para a sua função: louvor, liderança, administração, projeção e finanças.",
    pricingTitle: "Preços | Hosanna",
    pricingDesc:
      "Como a Hosanna é disponibilizada: uma plataforma modular em que a igreja usa as aplicações de que precisa.",
    aboutTitle: "Sobre | Hosanna",
    aboutDesc: "Porque existe a Hosanna e os princípios por trás da plataforma.",
    contactTitle: "Contacto | Hosanna",
    contactDesc:
      "Fale com a equipa Hosanna sobre a aplicação de música, o Studio, preços, parcerias ou apoio à sua igreja.",
    docsTitle: "Documentação | Hosanna",
    docsDesc:
      "Guias práticos da Hosanna sobre cifras ChordPro, planeamento de cultos, tons, capotraste, atalhos, biblioteca e importação e exportação.",
    termsTitle: "Termos de Serviço | Hosanna",
    termsDesc: "Termos de Serviço da plataforma e das aplicações Hosanna.",
    privacyTitle: "Política de Privacidade | Hosanna",
    privacyDesc:
      "Política de Privacidade da Hosanna: como protegemos os seus dados e os dados da Conta Google.",
    dpaTitle: "Acordo de Tratamento de Dados | Hosanna",
    dpaDesc:
      "Como a Hosanna trata dados pessoais por conta das igrejas ao abrigo do Artigo 28.º do RGPD.",
  },
  nav: {
    products: "Produtos",
    solutions: "Soluções",
    pricing: "Preços",
    about: "Sobre",
    contact: "Contacto",
    signIn: "Iniciar sessão",
    getStarted: "Começar",
    menu: "Menu",
    close: "Fechar",
    language: "Idioma",
    allProducts: "Todos os produtos",
    home: "Início",
  },
  groups: {
    platform: "Plataforma",
    worship: "Louvor",
    operations: "Operações",
    people: "Pessoas",
    stewardship: "Mordomia",
  },
  status: { live: "Disponível", soon: "Em breve", planned: "Previsto" },
  common: {
    learnMore: "Saber mais",
    openApp: "Abrir aplicação",
    tryDemo: "Experimentar a demonstração",
    concept: "Conceito · ainda não lançado",
    exploreApps: "Explorar as aplicações",
    worksWith: "Funciona com",
    availability: "Disponibilidade",
    liveNote: "Disponível hoje. Inicie sessão com a sua conta Hosanna.",
    soonNote:
      "Em desenvolvimento. As funcionalidades aqui descritas estão previstas e podem mudar antes do lançamento.",
    soonCta: "Começar pelas aplicações disponíveis",
    mobileApp: "Aplicação móvel para músicos",
    notFoundTitle: "Página não encontrada",
    notFoundBody: "A página que procura não existe ou foi movida.",
    goHome: "Voltar ao início",
  },
  home: {
    heroEyebrow: "A Suite Hosanna",
    heroTitle: "Toda a vida da igreja, ligada.",
    heroBody:
      "A Conta, a Música e o Planeamento já estão disponíveis para organizar cânticos, cultos e equipas. As restantes aplicações estão em desenvolvimento.",
    heroPrimary: "Começar",
    heroSecondary: "Explorar as aplicações",
    problemEyebrow: "Porque importa",
    problemTitle: "Um culto é preparado em várias ferramentas.",
    problemBody:
      "O repertório, a ordem do culto e as escalas podem acabar em sítios diferentes. Quando algo muda, alguém tem de atualizar cada um.",
    problems: [
      {
        t: "Informação dispersa",
        b: "Os detalhes de um só domingo estão em cinco sítios e ninguém sabe qual é o atual.",
      },
      {
        t: "Cânticos longe dos cultos",
        b: "O repertório e o plano do culto nunca se encontram, e o alinhamento é escrito de novo todas as semanas.",
      },
      {
        t: "Voluntários sem informação",
        b: "As equipas sabem tarde quem serve e o que têm de preparar.",
      },
      {
        t: "Os mesmos dados, outra vez",
        b: "Pessoas, eventos e cânticos são introduzidos à parte em cada ferramenta.",
      },
    ],
    ecoEyebrow: "Um só ecossistema",
    ecoTitle: "Seis aplicações, uma igreja.",
    ecoBody:
      "Cada aplicação cuida de uma área da vida da igreja. A Conta está por baixo de todas, para que pessoas, equipas e permissões o acompanhem de uma para outra.",
    ecoFoundation: "Base partilhada: uma conta, a sua organização, funções e permissões",
    ecoPick: "Selecione uma aplicação para ver o que abrange",
    exploreEyebrow: "As aplicações",
    exploreTitle: "Feitas para o trabalho real das suas equipas.",
    exploreBody:
      "Conta, Música e Planeamento estão disponíveis hoje. Presenter, Comunidade e Finanças estão em desenvolvimento.",
    flowEyebrow: "Fluxos ligados",
    flowTitle: "Prepare o culto num só fluxo.",
    flowBody:
      "O Planeamento liga o serviço aos cânticos da Música e mostra à equipa o que precisa de preparar.",
    flowSteps: [
      {
        t: "Defina a ordem",
        b: "Crie o serviço no Planeamento e acrescente os momentos do culto.",
      },
      {
        t: "Ligue os cânticos",
        b: "Escolha do repertório da Música. O serviço aponta para a cifra original.",
      },
      {
        t: "Prepare cada pessoa",
        b: "A equipa consulta as responsabilidades; os músicos abrem as cifras no telemóvel.",
      },
    ],
    actionEyebrow: "Em ação",
    actionTitle: "Um olhar mais de perto.",
    actionBody:
      "Veja a biblioteca, o editor ChordPro, o calendário e um serviço preparado nas demonstrações reais.",
    actionTabs: {
      library: "Repertório",
      editor: "Editor ChordPro",
      calendar: "Calendário",
      planner: "Plano do culto",
      mobile: "App de músicos",
      suite: "Início da Suite",
    },
    foundationEyebrow: "Base partilhada",
    foundationTitle: "A Conta mantém a organização e os acessos.",
    foundationBody:
      "A organização, os membros e as permissões são configurados uma vez. A Música e o Planeamento usam essa mesma base.",
    foundationItems: [
      { t: "Uma conta", b: "Uma só sessão para todas as aplicações Hosanna." },
      { t: "A sua organização", b: "A igreja, os membros e as equipas, configurados uma vez." },
      {
        t: "Funções e permissões",
        b: "Cada pessoa vê e altera apenas o que a sua função permite.",
      },
      { t: "Convites", b: "Convide membros e voluntários para a organização." },
    ],
    openEyebrow: "Aberta e prática",
    openTitle: "Tecnologia que respeita a forma como as igrejas trabalham.",
    openBody:
      "Fazemos escolhas práticas: formatos abertos, acesso offline onde importa e nada de que a equipa não precise.",
    openItems: [
      {
        t: "ChordPro aberto",
        b: "Importe e exporte cânticos no formato aberto ChordPro. O repertório continua a ser seu.",
      },
      {
        t: "Offline no palco",
        b: "A aplicação de músicos guarda as cifras no dispositivo e sincroniza quando volta a ter ligação.",
      },
      {
        t: "Tom e capotraste pessoais",
        b: "Defina o tom e o capotraste adequados ao seu instrumento.",
      },
      {
        t: "Simples por defeito",
        b: "Aplicações focadas em vez de um sistema enorme. Use só o que precisa.",
      },
      {
        t: "Os seus dados, exportáveis",
        b: "Faça cópia de segurança de cânticos, cultos e calendário quando quiser, e restaure-os depois.",
      },
      {
        t: "Relatórios honestos",
        b: "Os relatórios CCLI contam só os cânticos que um administrador confirma terem sido usados, um plano não é prova de uso.",
      },
    ],
    teamEyebrow: "Para cada voluntário",
    teamTitle: "Todos sabem quando servem.",
    teamBody:
      "A Hosanna cuida das pessoas por trás de cada culto, não só do plano, do primeiro convite até domingo de manhã.",
    teamItems: [
      {
        t: "Indique quando não pode",
        b: "Os membros bloqueiam as datas em que não podem servir, uma vez ou de forma repetida, e quem planeia vê o conflito antes de escalar.",
      },
      {
        t: "Responda a cada pedido",
        b: "Uma nova escala chega à sua caixa de entrada. Aceite ou recuse, e o coordenador é avisado logo.",
      },
      {
        t: "As suas escalas, no seu calendário",
        b: "Veja só as suas escalas e subscreva-as no Google Calendar, Apple Calendar ou Outlook.",
      },
      {
        t: "Rotações sem folhas de cálculo",
        b: "Distribua responsabilidades com justiça, fazendo rodar uma equipa ou mantendo uma pessoa fixa, automaticamente.",
      },
    ],
    pricingEyebrow: "Preços",
    pricingTitle: "Modular, como a plataforma.",
    pricingBody:
      "Um plano por igreja a partir de 12 € por mês, com 14 dias grátis e músicos ilimitados.",
    pricingCta: "Ver preços",
    ctaTitle: "Comece com as aplicações disponíveis.",
    ctaBody:
      "Crie a organização na Conta e use a Música e o Planeamento. Também pode explorar as demonstrações antes de começar.",
    ctaMusicDemo: "Experimentar a Música",
    ctaPlanningDemo: "Experimentar o Planeamento",
    faqTitle: "O que as equipas perguntam antes de começar.",
    faqBody:
      "Respostas claras sobre o que está disponível, o período experimental e o que se segue.",
    supportTitle: "Ajude a levar a Hosanna a mais igrejas.",
    supportBody:
      "Se este trabalho é importante para a sua igreja, pode apoiar a sua continuidade através da nossa campanha GoFundMe.",
    supportCta: "Apoiar a Hosanna no GoFundMe",
  },
  products,
  mobile: {
    title: "No palco, no seu bolso.",
    body: "A aplicação para músicos põe cada cifra na sua mão, no seu tom, no seu tamanho, mesmo sem internet.",
    downloadTitle: "O repertório acompanha a equipa.",
    downloadBody:
      "Abra o culto, ajuste a cifra à sua maneira e continue a tocar mesmo quando a rede falha. Obtenha a Hosanna Música para Android no Google Play.",
    androidLabel: "Disponível no Google Play",
    downloadCta: "Obter no Google Play",
    installNote: "Disponível para telemóveis e tablets Android.",
    features: [
      "Cifras digitais",
      "Transposição pessoal",
      "Capotraste",
      "Diagramas de acordes",
      "Metrónomo",
      "Deslocamento automático",
      "Texto ajustável",
      "Exportar PDF",
      "Sincronização offline",
      "Ciclo de quintas",
      "Anotações ao vivo",
    ],
  },
  migration: {
    title: "Traga consigo o repertório.",
    body: "Está a mudar de aplicação de cifras? O Studio já importa backups do Songbook Pro. As importações de outras plataformas estão planeadas e são identificadas como tal.",
    whereFrom: "De onde vêm as suas canções?",
    chordsAndSetlists: "Cifras e repertórios",
    availableLabel: "Disponível hoje",
    plannedLabel: "Planeado, ainda não disponível",
    importNote:
      "A importação do Songbook Pro aceita ficheiros .sbpbackup e dataFile.txt. Os ficheiros de áudio não são incluídos.",
    cta: "Abrir a Música para importar um backup",
    sources: [
      {
        name: "Songbook Pro",
        status: "live",
        detail: "Importe um arquivo .sbpbackup ou dataFile.txt para o repertório da Música.",
      },
      {
        name: "OnSong",
        status: "planned",
        detail: "A migração direta do OnSong está planeada, mas ainda não está disponível.",
      },
      {
        name: "Planning Center",
        status: "planned",
        detail: "A importação direta está planeada, mas ainda não está disponível.",
      },
      {
        name: "Chord1",
        status: "planned",
        detail: "A importação direta está planeada, mas ainda não está disponível.",
      },
    ],
  },
  solutions,
  pricing: {
    eyebrow: "Preços",
    title: "Um plano para toda a igreja.",
    body: "Uma subscrição por igreja cobre a sua equipa, com músicos ilimitados. Experimente grátis durante 14 dias, sem cartão para começar.",
    planName: "Hosanna Cloud",
    planDesc:
      "Música, Planeamento e Conta para a organização da sua igreja, com a aplicação móvel para músicos.",
    monthly: "Mensal",
    annual: "Anual",
    perMonth: "/ mês",
    perYear: "/ ano",
    monthlyBilledNote: "Faturado mensalmente",
    annualBilledNote: "Faturado anualmente",
    save: "Poupe {percent}% por ano",
    trial: "14 dias grátis",
    trialNote:
      "Não precisa de método de pagamento para começar. Acrescente um durante o período de experiência para continuar.",
    perChurch: "Faturado por organização · músicos ilimitados",
    features: [
      "Sincronização automática entre dispositivos",
      "Músicas e cultos ilimitados",
      "Exportação e impressão de cifras",
      "Cópias de segurança automáticas",
      "Suporte prioritário",
    ],
    cta: "Começar a experiência grátis",
    taxNote: "Preços em euros, lidos em tempo real da Conta Hosanna.",
    faqTitle: "Perguntas",
    faq: [
      {
        q: "Posso experimentar primeiro?",
        a: "Sim. Cada nova igreja tem 14 dias grátis sem cartão, e a Música e o Planeamento têm também espaços de demonstração que pode abrir já.",
      },
      {
        q: "O que acontece quando a experiência termina?",
        a: "Se acrescentou um método de pagamento, a subscrição continua. Se não, termina simplesmente, nada é cobrado.",
      },
      {
        q: "Os músicos têm de pagar?",
        a: "Não. A subscrição pertence à igreja e pode convidar todos os músicos de que precisar.",
      },
      {
        q: "Quando chegam as aplicações em breve?",
        a: "O Presenter, a Comunidade e as Finanças estão em desenvolvimento. Não anunciamos datas até estarem prontos.",
      },
    ],
  },
  about: {
    eyebrow: "Sobre a Hosanna",
    title: "Tecnologia que apoia as pessoas por trás de cada igreja.",
    body: "A Hosanna está a construir um conjunto de aplicações ligadas que ajudam as equipas da igreja a organizar o trabalho, colaborar e servir as suas comunidades.",
    problemTitle: "O problema que nos importa",
    problem: [
      "Muitas equipas usam uma mistura de ferramentas: uma para cânticos, outra para escalas, um grupo de mensagens para alterações, uma folha de cálculo para o resto. Cada uma funciona sozinha. Juntas, deixam a informação espalhada.",
      "O resultado é tempo gasto a coordenar sistemas em vez de pessoas. Nem todas as igrejas têm o mesmo problema, mas a maioria reconhece parte dele.",
    ],
    approachTitle: "A nossa abordagem",
    approach: [
      {
        t: "Ligadas, não isoladas",
        b: "Um serviço no Planeamento pode usar cânticos da Música, para a equipa consultar um plano e repertório ligados.",
      },
      {
        t: "Pensadas por responsabilidade",
        b: "A Música serve líderes de louvor e músicos; o Planeamento serve coordenadores e as pessoas que organizam.",
      },
      {
        t: "Uma fonte de referência",
        b: "O cântico é mantido na Música e ligado ao serviço, em vez de ser copiado para cada plano.",
      },
      {
        t: "Disponível hoje, claro sobre o futuro",
        b: "Conta, Música e Planeamento estão disponíveis. Presenter, Comunidade e Finanças continuam em desenvolvimento.",
      },
    ],
    suiteTitle: "Uma plataforma ligada",
    suiteBody:
      "Conta, Música e Planeamento estão disponíveis hoje. As restantes aplicações estão identificadas como estando em desenvolvimento.",
    designTitle: "Como desenhamos",
    design: [
      "Partimos da tarefa. Por exemplo, um líder de louvor pode acrescentar ao serviço no Planeamento um cântico da Música; depois, os músicos abrem a cifra na aplicação móvel.",
      "Privilegiamos formatos portáteis como o ChordPro e o acesso offline às cifras, mantendo o repertório e o plano do serviço como referência partilhada.",
    ],
    futureTitle: "Para onde vamos",
    future:
      "A Conta, a Música e o Planeamento estão disponíveis hoje. O Presenter, a Comunidade e as Finanças estão em desenvolvimento e serão lançados quando estiverem prontos. Não publicamos datas que não possamos cumprir.",
    visionTitle: "A tecnologia deve apoiar o louvor, não complicá-lo.",
    visionBody:
      "A Hosanna procura reduzir o atrito entre a preparação e o louvor, dando às equipas da igreja mais espaço para servir pessoas.",
    visionQuote:
      "Que a Hosanna seja uma bênção para a sua igreja, a sua equipa de louvor e todos os que servem através da música.",
    openSourceTitle: "O código é público. Consulte, altere e contribua.",
    openSourceBody:
      "A suite Hosanna é publicada sob a licença AGPL-3.0-only. Pode consultar, modificar e redistribuir o código nos termos dessa licença. O Hosanna Cloud é um serviço gerido em separado.",
    openSourceLicense: "AGPL-3.0-only",
    openSourceAppCta: "Código da aplicação Música",
    openSourceSuiteCta: "Código da suite",
    ctaTitle: "Comece pelas aplicações que já estão prontas",
    ctaBody:
      "Explore a Música e o Planeamento, ou comece um teste gratuito de 14 dias para a sua igreja.",
  },
  contact: {
    eyebrow: "Contacto",
    title: "Vamos falar sobre a sua igreja",
    body: "Dúvidas sobre o Hosanna Studio, a aplicação móvel, os preços ou uma parceria? Envie uma mensagem e responderemos assim que possível.",
    formTitle: "Enviar mensagem",
    formBody:
      "Preencha o formulário e enviamos a sua mensagem diretamente para a nossa caixa de entrada.",
    nameLabel: "Nome",
    namePlaceholder: "O seu nome",
    churchLabel: "Igreja",
    churchPlaceholder: "A sua igreja (opcional)",
    emailLabel: "E-mail",
    emailPlaceholder: "voce@igreja.pt",
    subjectLabel: "Assunto",
    subjectTechnical: "Suporte técnico",
    subjectFeature: "Sugestão de funcionalidade",
    subjectPricing: "Questão sobre preços",
    subjectPartnership: "Parceria",
    subjectOther: "Outro",
    messageLabel: "Mensagem",
    messagePlaceholder: "Como podemos ajudar?",
    send: "Enviar mensagem",
    sending: "A enviar...",
    successMessage: "Obrigado pelo contacto. A sua mensagem foi enviada e responderemos em breve.",
    errorMessage:
      "Não foi possível enviar a sua mensagem. Tente novamente ou envie um e-mail diretamente.",
    formNote:
      "Este formulário envia a sua mensagem através do Web3Forms. Usamos os seus dados apenas para responder.",
    privacyConsent: "Usamos os seus dados apenas para responder. Consulte a",
    emailTitle: "Enviar um e-mail",
    emailBody: "Prefere escrever diretamente? Envie uma mensagem para",
    responseTitle: "Tempo de resposta",
    responseBody: "Normalmente respondemos em dois dias úteis.",
    communityTitle: "Acompanhe as novidades",
    communityBody: "Leia as atualizações no blogue ou acompanhe o trabalho open source no GitHub.",
    blogCta: "Ler o blogue",
    githubCta: "Ver no GitHub",
  },
  legal: {
    eyebrow: "Informação legal",
    onThisPage: "Nesta página",
    updated: "Última atualização",
    version: "Versão",
    readingTime: "{count} min de leitura",
    related: "Documentos legais",
    contactTitle: "Dúvidas sobre este documento?",
    contactBody: "Escreve-nos e respondemos assim que possível.",
    contactCta: "Contactar a Hosanna",
    backToTop: "Voltar ao topo",
  },
  cookieConsent: {
    title: "Privacidade e Cookies",
    compactSummary:
      "Usamos cookies essenciais para segurança e um cookie opcional de métricas (PostHog). Nunca vendemos os seus dados.",
    viewDetails: "Ver detalhes",
    hideDetails: "Ocultar detalhes",
    essentialTitle: "Essenciais",
    essentialShort: "autenticação e segurança (sempre ativos)",
    analyticsTitle: "Métricas (PostHog)",
    analyticsShort: "métricas anónimas de utilização (opcional)",
    acceptAnalytics: "Aceitar métricas",
    essentialOnly: "Apenas essenciais",
    acceptedConfirm: "Métricas ativadas",
    essentialConfirm: "Apenas cookies essenciais",
    cookieSettings: "Definições de cookies",
  },
  footer: {
    tagline: "Aplicações ligadas para toda a igreja.",
    productsTitle: "Produtos",
    solutionsTitle: "Soluções",
    companyTitle: "Hosanna",
    mainSite: "hosanna.live",
    rights: "Todos os direitos reservados.",
    legalTitle: "Recursos",
    docs: "Documentação",
    terms: "Termos de Serviço",
    privacy: "Política de Privacidade",
    dpa: "Acordo de Tratamento de Dados",
    contact: "Contacto",
    blog: "Blogue",
  },
  previews: {
    library: "Repertório",
    search: "Pesquisar cânticos",
    songs: "Cânticos",
    folders: "Pastas",
    collections: "Coleções",
    key: "Tom",
    tempo: "Andamento",
    calendar: "Calendário",
    today: "Hoje",
    service: "Culto de domingo",
    order: "Ordem do culto",
    team: "Equipa",
    welcome: "Boas-vindas",
    sermon: "Pregação",
    offering: "Ofertório",
    sendOff: "Bênção",
    yourApps: "As suas aplicações",
    organization: "Organização",
    transpose: "Transpor",
    capo: "Capotraste",
    metronome: "Metrónomo",
    live: "Ao vivo",
    next: "A seguir",
    people: "Pessoas",
    groups: "Grupos",
    giving: "Donativos",
    funds: "Fundos",
    budget: "Orçamento",
    sunday: "Domingo",
  },
};
