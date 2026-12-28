// SPDX-License-Identifier: AGPL-3.0-only
import type { Dict } from "../en";

export const products: Dict["products"] = {
  account: {
    name: "Conta",
    tagline: "A base da suite",
    summary:
      "Sessão, organização da igreja, membros, funções e o acesso a todas as aplicações Hosanna.",
    heroTitle: "Uma conta para toda a suite.",
    heroBody:
      "A Conta guarda quem é, a que igreja pertence e o que pode fazer, para que todas as aplicações Hosanna funcionem em conjunto desde a primeira sessão.",
    purposeTitle: "A ligar tudo, discretamente",
    purpose:
      "A Conta não é mais um sistema de gestão de igreja. É a camada partilhada que permite à Música, ao Planeamento e às próximas aplicações reconhecer as mesmas pessoas, equipas e permissões.",
    capabilities: [
      {
        t: "Sessão segura",
        b: "Uma identidade e definições de segurança para todas as aplicações.",
      },
      { t: "Organizações", b: "Crie a sua igreja e faça a gestão dos membros." },
      { t: "Convites", b: "Convide líderes, músicos e voluntários." },
      { t: "Funções e permissões", b: "Decida quem pode ver, editar e administrar." },
      { t: "Faturação", b: "Subscrições geridas num só lugar." },
      {
        t: "Início da Suite",
        b: "Um início para todas as aplicações, notificações e definições.",
      },
      {
        t: "Calendário pessoal",
        b: "Cada voluntário vê só as suas escalas e pode subscrevê-las no Google, Apple ou Outlook.",
      },
      {
        t: "Cópia de segurança",
        b: "Exporte cânticos, cultos e calendário, e restaure-os quando precisar.",
      },
    ],
    workflowTitle: "Receber um novo voluntário",
    workflow: [
      "Convide-o por email a partir da Conta.",
      "Cria uma única sessão Hosanna.",
      "A sua função dá-lhe o acesso certo na Música e no Planeamento.",
      "Abre todas as aplicações a partir do seletor.",
    ],
    relation:
      "Todas as aplicações Hosanna dependem da Conta para identidade, organizações e permissões.",
  },
  music: {
    name: "Música",
    tagline: "O espaço de trabalho da equipa de louvor",
    summary:
      "O repertório partilhado da igreja com cifras ChordPro, coleções, alinhamentos e colaboração em equipa.",
    heroTitle: "Os cânticos da igreja, prontos para cada culto.",
    heroBody:
      "Mantenha um repertório partilhado de cânticos e cifras, edite em ChordPro, organize coleções e prepare alinhamentos com a equipa, e leve tudo para o palco no telemóvel.",
    purposeTitle: "Um repertório em que toda a equipa confia",
    purpose:
      "Acabaram-se os PDFs desatualizados e as cifras em pastas pessoais. A Música guarda a versão atual de cada cântico num só lugar para toda a equipa.",
    capabilities: [
      { t: "Repertório partilhado", b: "Um repertório pesquisável para a igreja." },
      { t: "Editor ChordPro", b: "Edite acordes e letras num editor claro e focado." },
      { t: "Pastas e coleções", b: "Organize por época, tema ou equipa." },
      { t: "Metadados", b: "Tom, andamento, compasso e ligações de referência." },
      { t: "Alinhamentos", b: "Prepare o que a equipa vai tocar." },
      {
        t: "Importação assistida",
        b: "Traga cifras existentes com importação assistida por IA, quando disponível.",
      },
      {
        t: "Relatórios CCLI",
        b: "Confirme os cânticos usados e prepare um CSV mensal para rever antes de o submeter na CCLI. A Hosanna não o submete por si.",
      },
      {
        t: "Assistente Logos",
        b: "Peça ajuda ao Logos com cânticos e cultos, dentro da aplicação.",
      },
    ],
    workflowTitle: "De um cântico novo até domingo",
    workflow: [
      "Importe ou escreva o cântico em ChordPro.",
      "Acrescente tom, andamento e uma ligação.",
      "Coloque-o numa coleção ou alinhamento.",
      "Os músicos abrem-no no telemóvel no seu tom.",
    ],
    relation: "O Planeamento usa cânticos da Música, por isso os cultos nunca duplicam cânticos.",
  },
  planning: {
    name: "Planeamento",
    tagline: "O que acontece, quando e quem participa",
    summary:
      "Calendário da igreja, eventos, cultos, disponibilidade e responsabilidades num só espaço.",
    heroTitle: "Planeie cada culto e evento com confiança.",
    heroBody:
      "Veja todo o calendário da igreja, construa cultos ponto a ponto e saiba quem está disponível e responsável por cada parte.",
    purposeTitle: "Coordenação sem andar atrás das pessoas",
    purpose:
      "O Planeamento dá a líderes e equipas um só lugar para as perguntas de cada semana: o que acontece, quando acontece e quem participa.",
    capabilities: [
      { t: "Calendário da igreja", b: "Todos os eventos e cultos numa vista." },
      { t: "Eventos", b: "Planeie encontros, reuniões e datas especiais." },
      { t: "Plano do culto", b: "Construa a ordem de cada culto ponto a ponto." },
      { t: "Disponibilidade", b: "Saiba quem pode servir antes de fazer as escalas." },
      { t: "Responsabilidades", b: "Deixe claro quem lidera cada parte." },
      { t: "Análises", b: "Perceba padrões ao longo dos cultos." },
      {
        t: "Rotações justas",
        b: "Atribua à mão, a todos, a uma pessoa fixa, ou faça rodar uma equipa automaticamente.",
      },
      {
        t: "Aceitar ou recusar",
        b: "Os voluntários respondem a cada escala, e os coordenadores sabem quem confirmou.",
      },
    ],
    workflowTitle: "Preparar o próximo domingo",
    workflow: [
      "Abra o culto a partir do calendário.",
      "Defina a ordem do culto.",
      "Acrescente cânticos do repertório da Música.",
      "Atribua responsabilidades a pessoas disponíveis.",
    ],
    relation: "O Planeamento usa cânticos da Música e vai entregar cultos preparados ao Presenter.",
  },
  presenter: {
    name: "Presenter",
    tagline: "Projeção ao vivo para o culto",
    summary:
      "Aplicação prevista para projetar letras, Escrituras, diapositivos e multimédia durante o culto.",
    heroTitle: "Do plano para o ecrã.",
    heroBody:
      "O Presenter está a ser desenhado para pegar num culto preparado no Planeamento e na Música e conduzi-lo ao vivo (letras, Escrituras, diapositivos e multimédia) a partir da régie.",
    purposeTitle: "Produção ao vivo, já preparada",
    purpose:
      "Em vez de reconstruir o culto noutra ferramenta de projeção, o Presenter pretende partir do trabalho que a equipa já fez.",
    capabilities: [
      {
        t: "Controlo do culto ao vivo",
        b: "Previsto: conduzir o culto a partir de uma aplicação de régie.",
      },
      { t: "Letras e Escrituras", b: "Previsto: projetar cânticos e leituras para a sala." },
      { t: "Diapositivos e multimédia", b: "Previsto: imagens, vídeos e diapositivos." },
      {
        t: "Ecrãs para sala e palco",
        b: "Previsto: saídas separadas para a congregação e para a equipa.",
      },
      { t: "Deixas e anotações", b: "Previsto: indicações ao vivo para a equipa." },
      {
        t: "Offline após sincronizar",
        b: "Previsto: conduzir o culto sem internet depois de sincronizar.",
      },
    ],
    workflowTitle: "Fluxo previsto",
    workflow: [
      "O culto é preparado no Planeamento.",
      "Os cânticos vêm da Música.",
      "O Presenter sincroniza o culto na régie.",
      "O operador conduz ao vivo, mesmo offline.",
    ],
    relation: "Está previsto que o Presenter leia cultos do Planeamento e cânticos da Música.",
  },
  community: {
    name: "Comunidade",
    tagline: "Pessoas, grupos e vida da igreja",
    summary: "Aplicação prevista para pessoas, agregados, grupos, comunicação e envolvimento.",
    heroTitle: "Cuidar das pessoas além do domingo.",
    heroBody:
      "A Comunidade está a ser desenhada para ajudar as igrejas a conhecer as suas pessoas, organizar grupos e comunicar bem ao longo da semana.",
    purposeTitle: "Relações, organizadas",
    purpose:
      "A Comunidade pretende trazer a informação dos membros, os grupos e a comunicação para a mesma plataforma dos cultos e das equipas.",
    capabilities: [
      { t: "Pessoas e agregados", b: "Previsto: perfis de membros e ligações familiares." },
      { t: "Grupos e classes", b: "Previsto: pequenos grupos, classes e ministérios." },
      { t: "Avisos e publicações", b: "Previsto: partilhar notícias com a igreja." },
      { t: "Pregações e séries", b: "Previsto: registo do ensino." },
      { t: "Formulários e pedidos de oração", b: "Previsto: recolher informação e pedidos." },
      { t: "Check-in e presenças", b: "Previsto: saber quem está presente." },
    ],
    workflowTitle: "Fluxo previsto",
    workflow: [
      "Um visitante preenche um formulário.",
      "Passa a ser uma pessoa na Comunidade.",
      "Junta-se a um grupo.",
      "Os líderes acompanham e mantêm o contacto.",
    ],
    relation:
      "Está previsto que a Comunidade partilhe pessoas e permissões através da Conta e se ligue ao Planeamento.",
  },
  finance: {
    name: "Finanças",
    tagline: "Donativos e mordomia, com clareza",
    summary: "Aplicação prevista para donativos, fundos, orçamentos, despesas e relatórios.",
    heroTitle: "Mordomia com clareza.",
    heroBody:
      "As Finanças estão a ser desenhadas para tesoureiros e líderes que querem finanças organizadas, transparentes e fáceis de perceber.",
    purposeTitle: "Responsável por natureza",
    purpose:
      "As Finanças pretendem trazer donativos, orçamentos e relatórios para a mesma plataforma de confiança do resto da vida da igreja.",
    capabilities: [
      { t: "Donativos online e manuais", b: "Previsto: registar donativos como chegarem." },
      { t: "Fundos", b: "Previsto: afetar cada donativo ao fim certo." },
      { t: "Orçamentos", b: "Previsto: planear o ano." },
      { t: "Despesas", b: "Previsto: acompanhar gastos face ao orçamento." },
      {
        t: "Relatórios e declarações",
        b: "Previsto: relatórios claros e declarações de donativos.",
      },
      { t: "Histórico financeiro", b: "Previsto: um registo fiável ao longo do tempo." },
    ],
    workflowTitle: "Fluxo previsto",
    workflow: [
      "Os donativos são registados online ou à mão.",
      "Cada donativo vai para um fundo.",
      "Os gastos são acompanhados face ao orçamento.",
      "Os líderes analisam relatórios claros.",
    ],
    relation:
      "Está previsto que as Finanças usem a Conta para permissões e se liguem à Comunidade para os doadores.",
  },
};
