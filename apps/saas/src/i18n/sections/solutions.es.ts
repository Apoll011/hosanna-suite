// SPDX-License-Identifier: AGPL-3.0-only
import type { Dict } from "../en";

export const solutions: Dict["solutions"] = {
  worshipDeep: [
    {
      t: "Mantén un acorde de referencia",
      b: "Edita las canciones en ChordPro y organízalas en carpetas o colecciones. El tono, el tempo y las notas de arreglo permanecen junto al mismo acorde.",
    },
    {
      t: "Enlaza el repertorio con el plan del culto",
      b: "Añade canciones de Música directamente al servicio en Planificación. El equipo puede abrir el orden y encontrar los acordes vinculados.",
    },
    {
      t: "Adapta cada instrumento sin cambiar el acorde compartido",
      b: "En el móvil, cada músico puede ajustar el tono, la cejilla y la lectura. Los acordes sincronizados siguen disponibles sin conexión.",
    },
  ],
  eyebrow: "Soluciones",
  title: "Las herramientas adecuadas para quienes sirven en tu iglesia.",
  body: "Cada persona en la iglesia tiene responsabilidades distintas. Hosanna reúne las herramientas para esas responsabilidades en un solo lugar conectado, para que cada equipo haga su parte sin perder de vista el conjunto.",
  relevant: "Aplicaciones implicadas",
  exploreTitle: "Explorar por equipo",
  seeHow: "Ver cómo funciona",
  workflowLabel: "Cómo funciona",
  capsLabel: "Qué ayuda, y por qué",
  flowEyebrow: "Aplicaciones disponibles",
  flowTitle: "Una base común, tres aplicaciones disponibles.",
  flowBody:
    "Cuenta gestiona la organización y los accesos. Música mantiene el repertorio; Planificación organiza cultos, eventos y equipos.",
  flow: [
    {
      t: "Cuenta",
      b: "Organización, miembros, invitaciones y permisos.",
    },
    { t: "Música", b: "Repertorio compartido, acordes ChordPro y colecciones." },
    { t: "Planificación", b: "Calendario, cultos, eventos y responsabilidades." },
  ],
  futureTitle: "En desarrollo",
  futureBody:
    "Presenter, Comunidad y Finanzas son extensiones previstas. Todavía no están disponibles.",
  startTitle: "Elige por dónde empezar",
  startBody:
    "Música y Planificación están disponibles hoy. Pruébalas con datos de ejemplo o empieza una prueba gratuita de 14 días para tu iglesia.",
  roles: {
    worship: {
      title: "Equipos de alabanza",
      short: "Canciones, repertorios y acordes en el escenario.",
      headline: "Del repertorio al escenario, sin perseguir papeles.",
      body: "Las canciones, el plan del culto y la preparación de cada músico están en el mismo flujo. Cuando cambia un acorde, todos ven la versión actual.",
      points: [
        "Repertorio compartido",
        "Acordes ChordPro y edición",
        "Repertorios del culto",
        "Aplicación móvil para músicos",
        "Tono y cejilla personales",
        "Acordes sin conexión",
      ],
      steps: [
        {
          t: "Un repertorio compartido",
          b: "Todas las canciones, tonos, tempos y acordes en un solo lugar, en carpetas y colecciones. Importa archivos ChordPro en lugar de volver a escribirlos.",
        },
        {
          t: "Preparar el culto juntos",
          b: "El orden del culto en Planificación apunta a las canciones de Música, así repertorio y acordes nunca se desajustan.",
        },
        {
          t: "Cada acorde a tu medida",
          b: "Cada músico elige su tono, cejilla y vista sin cambiar el acorde de nadie más.",
        },
        {
          t: "En el escenario, incluso sin conexión",
          b: "La aplicación móvil guarda los acordes en el dispositivo, así una mala conexión el domingo no importa.",
        },
      ],
      caps: [
        {
          t: "Editor ChordPro",
          b: "Un formato abierto hace que los acordes sean portables y fáciles de corregir.",
        },
        {
          t: "Anotaciones en vivo",
          b: "Las notas del ensayo se quedan con la canción para la próxima vez.",
        },
        {
          t: "Preparación del informe CCLI",
          b: "Hosanna prepara el informe a partir del uso confirmado para que lo revises; el envío a CCLI lo haces tú.",
        },
      ],
      ctaTitle: "Abre tu repertorio",
    },
    leadership: {
      title: "Liderazgo",
      short: "Ver cómo encaja la iglesia.",
      headline: "Ve las próximas semanas y quién las sostiene.",
      body: "Planificación reúne cultos, eventos y responsabilidades. Los líderes pueden consultar lo previsto y quién ha aceptado cada asignación sin cruzar mensajes y hojas de cálculo.",
      points: [
        "Próximos cultos y eventos",
        "Equipos y responsabilidades",
        "Visión de las actividades",
      ],
      steps: [
        {
          t: "Consulta las próximas fechas",
          b: "Los cultos y eventos aparecen juntos en el calendario de Planificación.",
        },
        {
          t: "Comprueba quién participa",
          b: "Cada servicio muestra las personas asignadas y el estado de sus respuestas.",
        },
        {
          t: "Usa una misma organización",
          b: "Cuenta gestiona los miembros y permisos que utilizan las aplicaciones disponibles.",
        },
      ],
      caps: [
        {
          t: "Rotaciones justas",
          b: "Las responsabilidades pueden rotar en el equipo, para que no sean siempre los mismos.",
        },
        { t: "Roles y permisos", b: "Cada persona ve lo que necesita para su rol, y nada más." },
        {
          t: "Disponibilidad antes de asignar",
          b: "Planificación permite registrar indisponibilidades para tenerlas en cuenta al asignar tareas.",
        },
      ],
      ctaTitle: "Ver un calendario de planificación",
    },
    administrators: {
      title: "Administración",
      short: "Calendarios, personas y accesos.",
      headline: "Cuentas, accesos y horarios, en orden.",
      body: "Quien administra mantiene las herramientas de la iglesia funcionando para todos. Hosanna le da un solo lugar para la organización, las personas y lo que cada una puede hacer.",
      points: [
        "Gestión de la organización y cuentas",
        "Invitaciones y accesos",
        "Roles y permisos",
        "Eventos, horarios y coordinación",
      ],
      steps: [
        {
          t: "Crear la organización",
          b: "Crea tu iglesia una vez en Cuenta. Todas las aplicaciones la usan.",
        },
        {
          t: "Invitar a personas",
          b: "Envía invitaciones y elige qué puede ver y cambiar cada persona.",
        },
        {
          t: "Coordinar el calendario",
          b: "Planifica eventos y cultos en Planificación y asigna a quienes sirven.",
        },
        {
          t: "Proteger los datos",
          b: "Exporta y restaura las canciones, cultos y agenda de la iglesia cuando necesites una copia.",
        },
      ],
      caps: [
        {
          t: "Selector de aplicaciones",
          b: "Un solo inicio de sesión pasa entre Música, Planificación y las aplicaciones que vendrán.",
        },
        {
          t: "Disponibilidad",
          b: "Los voluntarios marcan las fechas en que no pueden servir, y los turnos parten de la realidad.",
        },
        {
          t: "Copia de seguridad y restauración",
          b: "Exporta y restaura los datos de la organización en Cuenta cuando necesites una copia.",
        },
      ],
      ctaTitle: "Empieza por tu organización",
    },
    presentation: {
      title: "Equipos de proyección",
      short: "Del plan a la pantalla.",
      headline: "Contenido en pantalla que sigue el plan del culto.",
      body: "Presenter está en desarrollo. Está previsto para tomar el culto preparado en Planificación, con las letras de Música, y dirigirlo en pantalla. Hasta entonces, el plan y las canciones ya están en el mismo lugar.",
      points: [
        "Orden del culto ya preparado",
        "Letras guardadas con cada canción",
        "Presenter previsto para control en vivo",
      ],
      steps: [
        {
          t: "El orden está en Planificación",
          b: "Disponible hoy: el equipo de proyección ve el mismo orden del culto que todos.",
        },
        {
          t: "Las letras viven en Música",
          b: "Disponible hoy: las letras se mantienen con cada canción, no se copian a diapositivas.",
        },
        {
          t: "Presenter lo lleva a la pantalla",
          b: "Previsto: control en vivo del culto preparado, funcionando sin conexión tras sincronizar.",
        },
      ],
      caps: [
        {
          t: "Nada que volver a escribir",
          b: "Como las canciones y el orden ya existen, no hay nada que reconstruir para la pantalla.",
        },
        {
          t: "Cambios de última hora",
          b: "Los cambios se hacen en Planificación, donde el equipo consulta el orden actual del servicio.",
        },
        {
          t: "Estado honesto",
          b: "Presenter aún no está disponible y sus funciones pueden cambiar.",
        },
      ],
      ctaTitle: "Prepara cultos hoy en Planificación",
    },
    finance: {
      title: "Tesorería",
      short: "Donativos y mayordomía.",
      headline: "Mayordomía, prevista sobre la misma base.",
      body: "Finanzas está en desarrollo para tesoreros y líderes. Está previsto que cubra donativos, fondos, presupuestos e informes, usando las personas y permisos que tu iglesia ya gestiona en Cuenta.",
      points: [
        "Donativos y contribuciones (previsto)",
        "Fondos y organización (previsto)",
        "Presupuestos y gastos (previsto)",
        "Informes (previsto)",
      ],
      steps: [
        {
          t: "Cuenta, hoy",
          b: "Disponible ahora: la organización, las personas y los permisos de la iglesia ya están definidos.",
        },
        {
          t: "Donativos y fondos",
          b: "Previsto: registrar contribuciones y organizarlas por fondo.",
        },
        {
          t: "Presupuestos e informes",
          b: "Previsto: seguir los gastos frente al presupuesto y compartir informes claros con el liderazgo.",
        },
      ],
      caps: [
        {
          t: "Permisos compartidos",
          b: "Está previsto que la información financiera sensible siga las mismas reglas de acceso que las demás aplicaciones.",
        },
        {
          t: "Conectada con Comunidad",
          b: "Previsto: los donantes son las mismas personas que tu iglesia ya conoce.",
        },
        { t: "Sin fechas prometidas", b: "Diremos cuándo Finanzas esté lista, no antes." },
      ],
      ctaTitle: "Empieza hoy con Cuenta",
    },
  },
};
