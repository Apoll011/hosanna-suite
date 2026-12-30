// SPDX-License-Identifier: AGPL-3.0-only
import type { Dict } from "../en";

export const solutions: Dict["solutions"] = {
  worshipDeep: [
    {
      t: "Mantenha uma cifra de referência",
      b: "Edite o cântico em ChordPro e organize-o em pastas ou coleções. Tom, andamento e notas de arranjo ficam junto da mesma cifra.",
    },
    {
      t: "Ligue o repertório ao plano do culto",
      b: "No Planeamento, acrescente cânticos diretamente da Música. A equipa abre o serviço e encontra a ordem e as cifras associadas.",
    },
    {
      t: "Prepare cada instrumento sem alterar a cifra comum",
      b: "No telemóvel, cada músico ajusta o tom, o capotraste e a leitura para si. As cifras sincronizadas continuam acessíveis offline.",
    },
  ],
  eyebrow: "Soluções",
  title: "As ferramentas certas para quem serve a sua igreja.",
  body: "Cada pessoa na igreja tem responsabilidades diferentes. A Hosanna reúne as ferramentas para essas responsabilidades num só lugar ligado, para que cada equipa faça a sua parte sem perder a visão do todo.",
  relevant: "Aplicações envolvidas",
  exploreTitle: "Explorar por equipa",
  seeHow: "Ver como funciona",
  workflowLabel: "Como funciona",
  capsLabel: "O que ajuda, e porquê",
  flowEyebrow: "Aplicações disponíveis",
  flowTitle: "Uma base comum, três aplicações disponíveis.",
  flowBody:
    "A Conta gere a organização e os acessos. A Música mantém o repertório; o Planeamento organiza cultos, eventos e equipas.",
  flow: [
    {
      t: "Conta",
      b: "Organização, membros, convites e permissões.",
    },
    {
      t: "Música",
      b: "Repertório partilhado, cifras ChordPro e coleções.",
    },
    {
      t: "Planeamento",
      b: "Calendário, cultos, eventos e responsabilidades.",
    },
  ],
  futureTitle: "Em desenvolvimento",
  futureBody:
    "Presenter, Comunidade e Finanças são extensões planeadas. Ainda não estão disponíveis.",
  startTitle: "Escolha por onde começar",
  startBody:
    "A Música e o Planeamento estão disponíveis hoje. Experimente com dados de exemplo ou comece um teste gratuito de 14 dias para a sua igreja.",
  roles: {
    worship: {
      title: "Equipas de louvor",
      short: "Cânticos, alinhamentos e cifras no palco.",
      headline: "Do repertório ao palco, sem andar atrás de papéis.",
      body: "Os cânticos, o plano do culto e a preparação de cada músico ficam no mesmo fluxo. Quando uma cifra muda, todos veem a versão atual.",
      points: [
        "Repertório partilhado",
        "Cifras ChordPro e edição",
        "Alinhamentos do culto",
        "Aplicação móvel para músicos",
        "Tom e capotraste pessoais",
        "Cifras offline",
      ],
      steps: [
        {
          t: "Um repertório partilhado",
          b: "Todos os cânticos, tons, andamentos e cifras num só lugar, em pastas e coleções. Importe ficheiros ChordPro em vez de os voltar a escrever.",
        },
        {
          t: "Preparar o culto em conjunto",
          b: "A ordem do culto no Planeamento aponta para os cânticos da Música, por isso o alinhamento e as cifras nunca se desencontram.",
        },
        {
          t: "Cada cifra à sua medida",
          b: "Cada músico escolhe o seu tom, capotraste e visualização sem alterar a cifra de mais ninguém.",
        },
        {
          t: "No palco, mesmo offline",
          b: "A aplicação móvel guarda as cifras no dispositivo, por isso uma rede fraca ao domingo não importa.",
        },
      ],
      caps: [
        {
          t: "Editor ChordPro",
          b: "Um formato aberto torna as cifras portáteis e fáceis de corrigir.",
        },
        {
          t: "Anotações ao vivo",
          b: "As notas do ensaio ficam com o cântico para a próxima vez.",
        },
        {
          t: "Preparação do relatório CCLI",
          b: "A Hosanna prepara o relatório a partir do uso confirmado para rever; o envio à CCLI é feito por si.",
        },
      ],
      ctaTitle: "Abrir o seu repertório",
    },
    leadership: {
      title: "Liderança",
      short: "Ver como a igreja se encaixa.",
      headline: "Veja as próximas semanas e quem as está a assegurar.",
      body: "O Planeamento reúne cultos, eventos e responsabilidades. Os líderes podem consultar o que está previsto e ver quem aceitou cada atribuição, sem cruzar mensagens e folhas de cálculo.",
      points: [
        "Próximos cultos e eventos",
        "Equipas e responsabilidades",
        "Visão sobre as atividades",
      ],
      steps: [
        {
          t: "Veja as próximas datas",
          b: "Cultos e eventos aparecem no mesmo calendário do Planeamento.",
        },
        {
          t: "Consulte quem está envolvido",
          b: "Cada serviço mostra as pessoas atribuídas e o estado das respostas.",
        },
        {
          t: "Use a mesma organização",
          b: "A Conta gere os membros e as permissões usadas nas aplicações disponíveis.",
        },
      ],
      caps: [
        {
          t: "Rotações justas",
          b: "As responsabilidades podem rodar pela equipa, para não serem sempre os mesmos.",
        },
        {
          t: "Funções e permissões",
          b: "Cada pessoa vê o que precisa para a sua função, e nada mais.",
        },
        {
          t: "Disponibilidade antes da escala",
          b: "O Planeamento permite registar indisponibilidades para as considerar ao atribuir responsabilidades.",
        },
      ],
      ctaTitle: "Ver um calendário de planeamento",
    },
    administrators: {
      title: "Administração",
      short: "Calendários, pessoas e acessos.",
      headline: "Contas, acessos e horários, em ordem.",
      body: "Quem administra mantém as ferramentas da igreja a funcionar para todos. A Hosanna dá-lhe um só lugar para a organização, as pessoas e o que cada uma pode fazer.",
      points: [
        "Gestão da organização e contas",
        "Convites e acessos",
        "Funções e permissões",
        "Eventos, horários e coordenação",
      ],
      steps: [
        {
          t: "Criar a organização",
          b: "Crie a igreja uma vez na Conta. Todas as aplicações a usam.",
        },
        {
          t: "Convidar pessoas",
          b: "Envie convites e escolha o que cada pessoa pode ver e alterar.",
        },
        {
          t: "Coordenar o calendário",
          b: "Planeie eventos e cultos no Planeamento e escale quem serve.",
        },
        {
          t: "Proteger os dados",
          b: "Exporte e restaure os cânticos, cultos e agenda da igreja quando precisar de uma cópia.",
        },
      ],
      caps: [
        {
          t: "Seletor de aplicações",
          b: "Uma só sessão passa entre a Música, o Planeamento e as aplicações que virão.",
        },
        {
          t: "Disponibilidade",
          b: "Os voluntários marcam as datas em que não podem servir, e as escalas partem da realidade.",
        },
        {
          t: "Cópia de segurança e restauro",
          b: "Exporte e restaure os dados da organização na Conta quando precisar de uma cópia.",
        },
      ],
      ctaTitle: "Comece pela sua organização",
    },
    presentation: {
      title: "Equipas de projeção",
      short: "Do plano para o ecrã.",
      headline: "Conteúdo no ecrã que segue o plano do culto.",
      body: "O Presenter está em desenvolvimento. Está previsto para pegar no culto preparado no Planeamento, com as letras da Música, e conduzi-lo no ecrã. Até lá, o plano e os cânticos já estão no mesmo lugar.",
      points: [
        "Ordem do culto já preparada",
        "Letras guardadas com cada cântico",
        "Presenter previsto para controlo ao vivo",
      ],
      steps: [
        {
          t: "A ordem fica no Planeamento",
          b: "Disponível hoje: a equipa de projeção vê a mesma ordem do culto que todos os outros.",
        },
        {
          t: "As letras vivem na Música",
          b: "Disponível hoje: as letras são mantidas com cada cântico, não copiadas para diapositivos.",
        },
        {
          t: "O Presenter leva tudo ao ecrã",
          b: "Previsto: controlo ao vivo do culto preparado, a funcionar offline depois de sincronizar.",
        },
      ],
      caps: [
        {
          t: "Nada para voltar a escrever",
          b: "Como os cânticos e a ordem já existem, não há nada a reconstruir para o ecrã.",
        },
        {
          t: "Mudanças de última hora",
          b: "As alterações são feitas no Planeamento, onde a equipa consulta a ordem atual.",
        },
        {
          t: "Estado honesto",
          b: "O Presenter ainda não foi lançado e as funcionalidades podem mudar.",
        },
      ],
      ctaTitle: "Prepare cultos hoje no Planeamento",
    },
    finance: {
      title: "Tesouraria",
      short: "Donativos e mordomia.",
      headline: "Mordomia, prevista sobre a mesma base.",
      body: "As Finanças estão em desenvolvimento para tesoureiros e líderes. Estão previstas para cobrir donativos, fundos, orçamentos e relatórios, usando as pessoas e permissões que a igreja já gere na Conta.",
      points: [
        "Donativos e contribuições (previsto)",
        "Fundos e organização (previsto)",
        "Orçamentos e despesas (previsto)",
        "Relatórios (previsto)",
      ],
      steps: [
        {
          t: "A Conta, hoje",
          b: "Disponível agora: a organização, as pessoas e as permissões da igreja já estão definidas.",
        },
        {
          t: "Donativos e fundos",
          b: "Previsto: registar contribuições e organizá-las por fundo.",
        },
        {
          t: "Orçamentos e relatórios",
          b: "Previsto: acompanhar despesas face ao orçamento e partilhar relatórios claros com a liderança.",
        },
      ],
      caps: [
        {
          t: "Permissões partilhadas",
          b: "A informação financeira sensível está prevista para seguir as mesmas regras de acesso das outras aplicações.",
        },
        {
          t: "Ligada à Comunidade",
          b: "Previsto: os doadores são as mesmas pessoas que a igreja já conhece.",
        },
        {
          t: "Sem datas prometidas",
          b: "Diremos quando as Finanças estiverem prontas, não antes.",
        },
      ],
      ctaTitle: "Comece hoje pela Conta",
    },
  },
};
