// SPDX-License-Identifier: AGPL-3.0-only
import type { Dict } from "../en";

export const products: Dict["products"] = {
  account: {
    name: "Cuenta",
    tagline: "La base de la suite",
    summary:
      "Inicio de sesión, organización de la iglesia, miembros, funciones y el acceso a todas las aplicaciones Hosanna.",
    heroTitle: "Una cuenta para toda la suite.",
    heroBody:
      "Cuenta guarda quién eres, a qué iglesia perteneces y qué puedes hacer, para que todas las aplicaciones Hosanna funcionen juntas desde el primer inicio de sesión.",
    purposeTitle: "Conectándolo todo, discretamente",
    purpose:
      "Cuenta no es otro sistema de gestión de iglesias. Es la capa compartida que permite a Música, Planificación y las próximas aplicaciones reconocer a las mismas personas, equipos y permisos.",
    capabilities: [
      {
        t: "Inicio de sesión seguro",
        b: "Una identidad y ajustes de seguridad para todas las aplicaciones.",
      },
      { t: "Organizaciones", b: "Crea tu iglesia y gestiona sus miembros." },
      { t: "Invitaciones", b: "Invita a líderes, músicos y voluntarios." },
      { t: "Funciones y permisos", b: "Decide quién puede ver, editar y administrar." },
      { t: "Facturación", b: "Suscripciones gestionadas en un solo lugar." },
      {
        t: "Inicio de la Suite",
        b: "Un inicio para todas tus aplicaciones, notificaciones y ajustes.",
      },
      {
        t: "Calendario personal",
        b: "Cada voluntario ve solo sus turnos y puede suscribirse desde Google, Apple u Outlook.",
      },
      {
        t: "Copia de seguridad",
        b: "Exporta canciones, cultos y calendario, y restáuralos cuando lo necesites.",
      },
    ],
    workflowTitle: "Dar la bienvenida a un voluntario",
    workflow: [
      "Invítalo por correo desde Cuenta.",
      "Crea un único inicio de sesión Hosanna.",
      "Su función le da el acceso correcto en Música y Planificación.",
      "Abre todas las aplicaciones desde el selector.",
    ],
    relation:
      "Todas las aplicaciones Hosanna dependen de Cuenta para identidad, organizaciones y permisos.",
  },
  music: {
    name: "Música",
    tagline: "El espacio de trabajo del equipo de alabanza",
    summary:
      "El repertorio compartido de la iglesia con acordes ChordPro, colecciones, listas y colaboración en equipo.",
    heroTitle: "Las canciones de tu iglesia, listas para cada culto.",
    heroBody:
      "Mantén un repertorio compartido de canciones y acordes, edita en ChordPro, organiza colecciones y prepara listas con tu equipo, y llévalo todo al escenario en el móvil.",
    purposeTitle: "Un repertorio en el que todo el equipo confía",
    purpose:
      "Se acabaron los PDF desactualizados y los acordes en carpetas personales. Música guarda la versión actual de cada canción en un solo lugar para todo el equipo.",
    capabilities: [
      { t: "Repertorio compartido", b: "Un repertorio con búsqueda para tu iglesia." },
      { t: "Editor ChordPro", b: "Edita acordes y letras en un editor claro y enfocado." },
      { t: "Carpetas y colecciones", b: "Organiza por temporada, tema o equipo." },
      { t: "Metadatos", b: "Tono, tempo, compás y enlaces de referencia." },
      { t: "Listas para el culto", b: "Prepara lo que tocará el equipo." },
      {
        t: "Importación asistida",
        b: "Trae acordes existentes con importación asistida por IA, donde esté disponible.",
      },
      {
        t: "Informes CCLI",
        b: "Confirma las canciones usadas y prepara un CSV mensual para revisar antes de enviarlo por CCLI. Hosanna no lo envía por ti.",
      },
      {
        t: "Asistente Logos",
        b: "Pide ayuda a Logos con canciones y cultos, dentro de la aplicación.",
      },
    ],
    workflowTitle: "De una canción nueva al domingo",
    workflow: [
      "Importa o escribe la canción en ChordPro.",
      "Añade tono, tempo y un enlace.",
      "Colócala en una colección o lista.",
      "Los músicos la abren en el móvil en su tono.",
    ],
    relation: "Planificación usa canciones de Música, así que los cultos nunca duplican canciones.",
  },
  planning: {
    name: "Planificación",
    tagline: "Qué pasa, cuándo y quién participa",
    summary:
      "Calendario de la iglesia, eventos, cultos, disponibilidad y responsabilidades en un solo espacio.",
    heroTitle: "Planifica cada culto y evento con confianza.",
    heroBody:
      "Ve todo el calendario de la iglesia, construye cultos punto por punto y sabe quién está disponible y es responsable de cada parte.",
    purposeTitle: "Coordinación sin perseguir a nadie",
    purpose:
      "Planificación da a líderes y equipos un solo lugar para las preguntas de cada semana: qué pasa, cuándo pasa y quién participa.",
    capabilities: [
      { t: "Calendario de la iglesia", b: "Todos los eventos y cultos en una vista." },
      { t: "Eventos", b: "Planifica encuentros, reuniones y fechas especiales." },
      { t: "Plan del culto", b: "Construye el orden de cada culto punto por punto." },
      { t: "Disponibilidad", b: "Sabe quién puede servir antes de organizar turnos." },
      { t: "Responsabilidades", b: "Deja claro quién dirige cada parte." },
      { t: "Análisis", b: "Entiende patrones a lo largo de los cultos." },
      {
        t: "Rotaciones justas",
        b: "Asigna a mano, a todos, a una persona fija, o rota un equipo automáticamente.",
      },
      {
        t: "Aceptar o rechazar",
        b: "Los voluntarios responden a cada turno y los coordinadores saben quién ha confirmado.",
      },
    ],
    workflowTitle: "Preparar el próximo domingo",
    workflow: [
      "Abre el culto desde el calendario.",
      "Define el orden del culto.",
      "Añade canciones del repertorio de Música.",
      "Asigna responsabilidades a personas disponibles.",
    ],
    relation: "Planificación usa canciones de Música y entregará cultos preparados a Presenter.",
  },
  presenter: {
    name: "Presenter",
    tagline: "Proyección en vivo para el culto",
    summary:
      "Aplicación prevista para proyectar letras, Escrituras, diapositivas y multimedia durante el culto.",
    heroTitle: "Del plan a la pantalla.",
    heroBody:
      "Presenter se está diseñando para tomar un culto preparado en Planificación y Música y dirigirlo en vivo (letras, Escrituras, diapositivas y multimedia) desde la cabina.",
    purposeTitle: "Producción en vivo, ya preparada",
    purpose:
      "En lugar de reconstruir el culto en otra herramienta de proyección, Presenter pretende partir del trabajo que el equipo ya ha hecho.",
    capabilities: [
      {
        t: "Control del culto en vivo",
        b: "Previsto: dirigir el culto desde una app de cabina.",
      },
      { t: "Letras y Escrituras", b: "Previsto: proyectar canciones y lecturas para la sala." },
      { t: "Diapositivas y multimedia", b: "Previsto: imágenes, vídeos y diapositivas." },
      {
        t: "Pantallas para sala y escenario",
        b: "Previsto: salidas separadas para la congregación y el equipo.",
      },
      { t: "Señales y anotaciones", b: "Previsto: indicaciones en vivo para el equipo." },
      {
        t: "Sin conexión tras sincronizar",
        b: "Previsto: dirigir el culto sin internet tras sincronizar.",
      },
    ],
    workflowTitle: "Flujo previsto",
    workflow: [
      "El culto se prepara en Planificación.",
      "Las canciones vienen de Música.",
      "Presenter sincroniza el culto en la cabina.",
      "El operador lo dirige en vivo, incluso sin conexión.",
    ],
    relation: "Está previsto que Presenter lea cultos de Planificación y canciones de Música.",
  },
  community: {
    name: "Comunidad",
    tagline: "Personas, grupos y vida de la iglesia",
    summary: "Aplicación prevista para personas, familias, grupos, comunicación y participación.",
    heroTitle: "Cuidar a las personas más allá del domingo.",
    heroBody:
      "Comunidad se está diseñando para ayudar a las iglesias a conocer a su gente, organizar grupos y comunicarse bien durante la semana.",
    purposeTitle: "Relaciones, organizadas",
    purpose:
      "Comunidad pretende traer la información de los miembros, los grupos y la comunicación a la misma plataforma de los cultos y los equipos.",
    capabilities: [
      { t: "Personas y familias", b: "Previsto: perfiles de miembros y vínculos familiares." },
      { t: "Grupos y clases", b: "Previsto: grupos pequeños, clases y ministerios." },
      { t: "Anuncios y publicaciones", b: "Previsto: compartir noticias con la iglesia." },
      { t: "Predicaciones y series", b: "Previsto: registro de la enseñanza." },
      {
        t: "Formularios y peticiones de oración",
        b: "Previsto: recoger información y peticiones.",
      },
      { t: "Registro y asistencia", b: "Previsto: saber quién está presente." },
    ],
    workflowTitle: "Flujo previsto",
    workflow: [
      "Un visitante rellena un formulario.",
      "Pasa a ser una persona en Comunidad.",
      "Se une a un grupo.",
      "Los líderes hacen seguimiento y mantienen el contacto.",
    ],
    relation:
      "Está previsto que Comunidad comparta personas y permisos a través de Cuenta y se conecte con Planificación.",
  },
  finance: {
    name: "Finanzas",
    tagline: "Ofrendas y mayordomía, con claridad",
    summary: "Aplicación prevista para ofrendas, fondos, presupuestos, gastos e informes.",
    heroTitle: "Mayordomía con claridad.",
    heroBody:
      "Finanzas se está diseñando para tesoreros y líderes que quieren unas finanzas organizadas, transparentes y fáciles de entender.",
    purposeTitle: "Responsable por diseño",
    purpose:
      "Finanzas pretende traer ofrendas, presupuestos e informes a la misma plataforma de confianza del resto de la vida de la iglesia.",
    capabilities: [
      { t: "Ofrendas en línea y manuales", b: "Previsto: registrar donativos como lleguen." },
      { t: "Fondos", b: "Previsto: asignar cada ofrenda al propósito correcto." },
      { t: "Presupuestos", b: "Previsto: planificar el año." },
      { t: "Gastos", b: "Previsto: seguir el gasto frente al presupuesto." },
      {
        t: "Informes y certificados",
        b: "Previsto: informes claros y certificados de donativos.",
      },
      { t: "Historial financiero", b: "Previsto: un registro fiable a lo largo del tiempo." },
    ],
    workflowTitle: "Flujo previsto",
    workflow: [
      "Las ofrendas se registran en línea o a mano.",
      "Cada ofrenda va a un fondo.",
      "El gasto se sigue frente al presupuesto.",
      "Los líderes revisan informes claros.",
    ],
    relation:
      "Está previsto que Finanzas use Cuenta para los permisos y se conecte con Comunidad para los donantes.",
  },
};
