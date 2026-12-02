/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import type { pt } from "./pt";

export const es: typeof pt = {
  "common": {
    "library": "Biblioteca",
    "collections": "Colecciones",
    "settings": "Configuración",
    "analytics": "Analíticas",
    "folders": "Carpetas",
    "root": "Raíz",
    "song": "Canción",
    "songs": "Canciones",
    "folder": "Carpeta",
    "score": "Puntuación",
    "location": "Ubicación",
    "or": "O"
  },
  "table": {
    "showing": "Mostrando",
    "to": "a",
    "of": "de",
    "display": "Mostrar:",
    "all": "Todos ({count})",
    "prevPage": "Página Anterior",
    "nextPage": "Página Siguiente"
  },
  "sidebar": {
    "drive": "Drive de {name}",
    "foldersCount": "Carpetas ({count})",
    "openSettings": "Configuración",
    "openAnalytics": "Analíticas",
    "switchWorkspace": "Cambiar de organización",
    "manageOrganization": "Gestionar organización"
  },
  "addressBar": {
    "atRootLevel": "En el Nivel Raíz",
    "upOneLevel": "Subir un nivel",
    "upToRoot": "Subir a la carpeta Raíz",
    "searchLibrary": "Buscar biblioteca...",
    "searchFolders": "Buscar carpetas...",
    "searchCollections": "Buscar colecciones...",
    "create": "Crear...",
    "createNew": "Crear Nuevo",
    "newSong": "Nueva Canción",
    "importSongs": "Importar Canciones de otro Proveedor",
    "newFolder": "Nueva Carpeta",
    "newCollection": "Nueva Colección"
  },
  "toolbar": {
    "filters": "Filtros",
    "openFilters": "Abrir Filtros Avanzados",
    "archived": "Archivados",
    "showArchived": "Mostrar archivados",
    "hideArchived": "Ocultar archivados",
    "sortServices": "Organizar cultos",
    "sortFiles": "Organizar archivos",
    "dateDesc": "Fecha: Reciente",
    "dateAsc": "Fecha: Antigua",
    "nameAsc": "Nombre (A-Z)",
    "nameDesc": "Nombre (Z-A)",
    "artistAsc": "Artista (A-Z)",
    "artistDesc": "Artista (Z-A)",
    "viewMode": "Modo de visualización",
    "gridView": "Vista en Cuadrícula",
    "listView": "Vista en Lista",
    "density": "Densidad de visualización",
    "comfortable": "Cómodo",
    "compact": "Compacto",
    "numberAsc": "Números (Menor-Mayor)",
    "numberDesc": "Números (Mayor-Menor)",
    "songNumberAsc": "Más canciones",
    "songNumberDesc": "Menos canciones"
  },
  "commandPalette": {
    "sections": {
      "currentSong": "Canción Actual"
    },
    "navDrive": "Ir a Drive (Inicio)",
    "navSongs": "Ir a Biblioteca de Canciones",
    "navServices": "Ir a Cultos / Planes",
    "navSettings": "Ir a Configuración del Sistema",
    "navOrganization": "Ir a ajustes de impresión",
    "navAnalytics": "Ir a Analíticas",
    "navAgenda": "Ir a Agenda",
    "createSong": "Crear Nueva Canción",
    "importCifra": "Importar Canción de CifraClub",
    "createFolder": "Crear Nueva Carpeta",
    "uploadFiles": "Subir Archivos",
    "openFilters": "Abrir Panel de Filtros Avanzados",
    "printSong": "Imprimir Canción: \"{title}\"",
    "moveSong": "Mover Canción: \"{title}\"",
    "deleteSong": "Eliminar Canción: \"{title}\"",
    "deleteService": "Eliminar Culto: \"{name}\""
  },
  "palette": {
    "searchPlaceholder": "Escriba un comando o busque en Hosanna Studio..."
  },
  "settings": {
    "pageDesc": "Apariencia, duraciones, responsabilidades y funciones de Studio.",
    "tabs": {
      "app": "Aplicación",
      "features": "Funcionalidades y soporte",
      "about": "Acerca de",
      "services": "Cultos",
      "responsibilities": "Responsabilidades"
    },
    "services": {
      "pageDesc": "Hora habitual de inicio y comportamiento al editar cultos."
    },
    "durations": {
      "pageDesc": "Duración predeterminada de canciones y sermones al armar un culto."
    },
    "responsibilities": {
      "pageDesc": "Roles de la agenda que puedes asignar al planificar cultos."
    },
    "billing": {
      "planName": "Hosanna Cloud"
    },
    "features": {
      "earlyAccess": {
        "title": "Funciones de acceso anticipado",
        "subtitle": "Activa o desactiva funciones beta.",
        "unavailable": "PostHog no está disponible en este entorno.",
        "empty": "No hay funciones de acceso anticipado disponibles.",
        "enrolled": "Inscrito",
        "docs": "Saber más",
        "comingSoon": "Próximamente",
        "interested": "Interesado",
        "loadError": "No se pudieron cargar las funciones."
      },
      "support": {
        "title": "Soporte y comentarios",
        "subtitle": "Habla con nosotros, reporta errores o pide funciones.",
        "unavailable": "El chat de soporte no está disponible en este entorno.",
        "noTickets": "Aún no hay conversaciones. Inicia una abajo.",
        "newTicket": "Nueva conversación",
        "startNew": "Iniciar nueva conversación",
        "requestFeature": "Pedir función",
        "requestFeatureMsg": "¡Hola! Me gustaría pedir una nueva función: ",
        "reportBug": "Reportar error",
        "reportBugMsg": "¡Hola! Me gustaría reportar un error: ",
        "chatEmpty": "Aún sin mensajes. Envía uno abajo.",
        "placeholder": "Escribe un mensaje… (Enter para enviar)",
        "restore": "Restaurar conversaciones",
        "restoreDesc": "Introduce tu correo para recibir un enlace que restaura tus conversaciones anteriores en este navegador.",
        "restoreSent": "Enlace de recuperación enviado, ¡revisa tu correo!",
        "emailPlaceholder": "tu@correo.com",
        "sendLink": "Enviar enlace",
        "loadError": "Algo salió mal al cargar esto.",
        "sendError": "No se pudo enviar el mensaje, inténtalo de nuevo.",
        "restoreRateLimited": "Demasiadas solicitudes, inténtalo de nuevo en un momento.",
        "restoreError": "No se pudo enviar el correo de recuperación.",
        "noMessagesYet": "Aún no hay mensajes",
        "messages": "mensajes",
        "loadMore": "Cargar más",
        "ai": "Asistente de IA",
        "team": "Soporte",
        "readOnlyTicket": "Esta no es tu conversación más reciente, así que no se pueden enviar respuestas desde aquí.",
        "startNewInstead": "Inicia un nuevo mensaje en su lugar"
      }
    },
    "offlineTitle": "Modo Sin Conexión",
    "offlineDesc": "La configuración de cuenta, organización y miembros requiere conexión a internet y está desactivada.",
    "appearance": {
      "navigationTitle": "Navegación y Estructura",
      "navigationDesc": "Ajuste cómo se disponen los repertorios y carpetas en su área de trabajo.",
      "showFolderTree": "Mostrar Árbol Jerárquico de Carpetas",
      "showFolderTreeDesc": "Muestra la estructura completa de carpetas y subcarpetas en la barra lateral izquierda.",
      "studioTitle": "Preferencias del Studio Musical",
      "studioDesc": "Opciones predeterminadas de visualización de acordes y letras para este navegador.",
      "onDevice": "En este Dispositivo",
      "showChords": "Mostrar Acordes por Defecto",
      "showChordsDesc": "Activa automáticamente la línea de acordes (ChordPro) al abrir el visor de canciones, ensayo y modo de proyección para músicos.",
      "songScoreTitle": "Puntuación de Canciones",
      "songScoreDesc": "Muestra un indicador de calidad en cada tarjeta de canción del explorador.",
      "songScoreBadge": "Explorador",
      "showSongScore": "Mostrar puntuación de la canción",
      "showSongScoreDesc": "Muestra una puntuación de completitud en cada tarjeta de canción del explorador.",
      "songScoreStyle": "Estilo de visualización",
      "scoreLayout": {
        "ring": "Anillo",
        "ringDesc": "Arco circular alrededor del icono de la canción",
        "bar": "Barra",
        "barDesc": "Barra de progreso fina debajo del título",
        "dots": "Puntos",
        "dotsDesc": "Fila de cinco indicadores",
        "badge": "Insignia",
        "badgeDesc": "Píldora de color con la puntuación"
      }
    },
    "toast": {
      "folderTreeVisible": "Árbol de carpetas visible en la barra lateral.",
      "folderTreeHidden": "Árbol de carpetas oculto.",
      "chordsVisible": "Acordes activos por defecto en las canciones.",
      "chordsHidden": "Solo letra visible por defecto.",
      "orgSaved": "¡Configuración de la organización guardada con éxito!",
      "orgSaveError": "Error al guardar la configuración: {error}"
    },
    "general": {
      "readOnly": "Solo Lectura",
      "durationsDesc": "Introduzca los tiempos promedio en minutos y segundos para estimar la duración de los cultos.",
      "songLabel": "Canción / Música",
      "sermonLabel": "Predicación / Sermón",
      "usualStartTime": "Hora habitual de inicio del culto",
      "usualStartTimeDesc": "Hora propuesta para eventos de tipo Culto Dominical y usada al imprimir cuando no hay evento de agenda vinculado.",
      "behaviorTitle": "Comportamiento del Orden del Culto",
      "showDuration": "Mostrar Duración Total Estimada",
      "showDurationDesc": "Suma los minutos de canciones y momentos de palabra para calcular el tiempo total del culto.",
      "showNotes": "Activar Notas e Indicaciones Técnicas",
      "showNotesDesc": "Permite a los líderes y al equipo añadir notas de dinámica, tono y observaciones en cada elemento.",
      "autoSave": "Guardar Borradores Automáticamente (Autoguardado)",
      "autoSaveDesc": "Guarda cambios continuos mientras prepara y reorganiza el orden musical.",
      "reset": "Restablecer Valores",
      "saving": "Guardando preferencias...",
      "save": "Guardar Preferencias",
      "loading": "Cargando preferencias de la organización...",
      "commError": "Error de comunicación",
      "responsibilities": {
        "title": "Responsabilidades de la Agenda",
        "count": {
          "one": "{count} responsabilidad",
          "other": "{count} responsabilidades"
        },
        "empty": "Aún no se ha creado ninguna responsabilidad.",
        "hint": "Los cambios se aplican al guardar los ajustes.",
        "newLabel": "Nueva responsabilidad",
        "nameLabel": "Nombre",
        "namePlaceholder": "Ej: Vídeo, Transmisión...",
        "iconLabel": "Icono",
        "colorLabel": "Color",
        "add": "Añadir",
        "remove": "Eliminar responsabilidad"
      }
    },
    "workspace": {
      "switchOrgError": "No se pudo cambiar de organización: {error}"
    },
    "about": {
      "title": "Acerca de Hosanna Studio",
      "controlPanel": "Panel de Control",
      "copyright": "© {year} Embrace & Tiago Inês. Código bajo licencia AGPL-3.0-only.",
      "studioVersion": "Versión de Studio",
      "openSourceBanner": "¡Este proyecto es <strong>open-source</strong>! Creemos en el software libre para equipar y apoyar comunidades.",
      "viewRepo": "Ver Repositorio",
      "supportedFormats": "Formatos de Importación Compatibles",
      "thirdPartyLicenses": "Licencias de Bibliotecas de Terceros ({count})",
      "productTourTitle": "Tour del producto",
      "productTourDesc": "Repasa lo esencial de la interfaz adaptado a tu rol en la organización.",
      "productTourRelaunch": "Iniciar tour",
      "interactiveTourRelaunch": "Tour interactivo"
    }
  },
  "tour": {
    "product": {
      "missedTitle": "Tour del producto disponible",
      "missedDesc": "Hay un tour guiado de las funciones esenciales. ¿Quieres verlo ahora?",
      "missedAction": "Iniciar tour",
      "unavailableTitle": "Tour no disponible",
      "unavailableDesc": "No se pudo iniciar el tour en esta pantalla. Vuelve a Drive e inténtalo de nuevo.",
      "controls": {
        "next": "Siguiente",
        "previous": "Anterior",
        "done": "Listo",
        "close": "Cerrar",
        "progress": "{{current}} de {{total}}",
        "tryInteractive": "Tour interactivo"
      },
      "welcome": {
        "title": "Bienvenido a Hosanna Studio",
        "description": "Este tour rápido destaca lo esencial para tu rol. Puedes saltarlo cuando quieras y relanzarlo en Ajustes → Acerca de."
      },
      "drive": {
        "title": "Drive",
        "description": "Aquí vive la biblioteca de la organización: carpetas y canciones, como un explorador de archivos."
      },
      "library": {
        "title": "Biblioteca",
        "description": "Ve todas las canciones en un solo lugar, sin importar la carpeta."
      },
      "collections": {
        "title": "Colecciones",
        "description": "Agrupa canciones en listas reutilizables para ensayos o temas."
      },
      "services": {
        "title": "Servicios",
        "description": "Arma el orden de alabanza con canciones, notas y momentos del servicio."
      },
      "agenda": {
        "title": "Agenda",
        "description": "Planifica eventos y vincúlalos a servicios cuando lo necesites."
      },
      "search": {
        "title": "Búsqueda",
        "description": "Encuentra rápido carpetas, canciones y servicios. Hay sintaxis avanzada en el icono de ayuda."
      },
      "create": {
        "title": "Crear",
        "description": "Usa el botón + para crear canciones, carpetas, servicios y más, según tus permisos."
      },
      "settings": {
        "title": "Cuenta y ajustes",
        "description": "Accede a preferencias personales, organización y más desde tu perfil."
      },
      "finish": {
        "title": "Listo para empezar",
        "description": "Puedes relanzar este tour en Ajustes → Acerca de. Para practicar con datos de demostración, prueba el tour interactivo."
      }
    },
    "interactive": {
      "controls": {
        "next": "Siguiente",
        "skipStep": "Saltar paso",
        "skipTour": "Salir del tour",
        "waiting": "Haz la acción indicada (o salta este paso).",
        "done": "Listo",
        "progress": "{{current}} de {{total}}"
      },
      "intro": {
        "welcome": {
          "title": "Tour interactivo",
          "description": "Este es un entorno de demostración aislado. En algunos pasos el tour espera una acción; en otros solo hay que pulsar Siguiente. Pulsa Siguiente para empezar."
        },
        "sandbox": {
          "title": "Datos seguros",
          "description": "Nada de aquí se sincroniza con tu organización real. Explora con libertad. Pulsa Siguiente para continuar."
        }
      },
      "folders": {
        "createBtn": {
          "title": "Abrir el menú Crear",
          "description": "Haz clic en el botón + para ver qué puedes crear."
        },
        "create": {
          "title": "Crear una carpeta",
          "description": "Crea una carpeta nueva, elige “Nueva carpeta” en el menú (p. ej. “Ensayos”). El tour avanza cuando exista."
        },
        "drive": {
          "title": "Drive",
          "description": "Las carpetas organizan la biblioteca. Luego puedes arrastrar canciones entre ellas."
        }
      },
      "songs": {
        "create": {
          "title": "Crear una canción",
          "description": "Usa + → Nueva canción. Luego el tour te pedirá abrirla en el editor."
        },
        "open": {
          "title": "Abrir una canción",
          "description": "Ve a Biblioteca y abre la canción que creaste (doble clic en una fila). También puedes hacerlo con doble clic en Drive."
        }
      },
      "chordpro": {
        "editor": {
          "title": "Editor ChordPro",
          "description": "Este es el editor. En líneas vacías puedes usar atajos que el editor completa solo, como snippets inteligentes."
        },
        "snippets": {
          "title": "TAB completa directivas",
          "description": "En una línea vacía escribe a (o artist) y pulsa TAB: el editor rellena {artist: …}. El texto queda seleccionado: escribe encima y pulsa TAB otra vez para el siguiente campo. Prueba también t (title) o ! para una plantilla completa."
        },
        "chords": {
          "title": "Acordes con [ ]",
          "description": "Escribe acordes entre corchetes, p. ej. [G] o [Am], encima de la letra. La vista previa los formatea."
        },
        "preview": {
          "title": "Vista previa",
          "description": "Mira el resultado a la derecha mientras editas: ideal para ensayar e imprimir."
        },
        "save": {
          "title": "Guardar cambios",
          "description": "Practica un snippet o un acorde y guarda (Ctrl+S o el botón) para continuar."
        }
      },
      "collections": {
        "nav": {
          "title": "Colecciones",
          "description": "Abre Colecciones en la barra lateral."
        },
        "create": {
          "title": "Crear una colección",
          "description": "Crea una colección (p. ej. “Navidad”) para agrupar canciones reutilizables."
        },
        "backToDrive": {
          "title": "Volver a Drive",
          "description": "Ahora vuelve a Drive: usaremos los mismos atajos que un explorador de archivos."
        },
        "selection": {
          "title": "Seleccionar como en el explorador",
          "description": "Haz clic en un elemento para seleccionarlo. Ctrl+clic (⌘ en Mac) añade más; Shift+clic selecciona un rango. También puedes arrastrar en el espacio vacío de Drive para dibujar una selección (marquee) sobre varios elementos. Prueba a seleccionar algo."
        },
        "openFolder": {
          "title": "Abrir una carpeta",
          "description": "Haz doble clic en una carpeta (o selecciónala y pulsa Enter) para entrar."
        },
        "selectAll": {
          "title": "Seleccionar todo",
          "description": "Dentro de la carpeta, pulsa Ctrl+A (⌘+A en Mac) para seleccionar todos los elementos."
        },
        "contextMenu": {
          "title": "Menú contextual",
          "description": "Con la selección activa, haz clic derecho en uno de los elementos seleccionados."
        },
        "addSongs": {
          "title": "Añadir a la colección",
          "description": "En el menú, elige “Añadir a la Colección” y confirma la colección que creaste."
        }
      },
      "services": {
        "nav": {
          "title": "Servicios",
          "description": "Abre Servicios en la barra lateral."
        },
        "create": {
          "title": "Crear un servicio",
          "description": "Crea un servicio nuevo. Luego el tour te pedirá abrirlo y armar el orden de alabanza."
        },
        "builder": {
          "title": "Constructor del culto",
          "description": "Abre el servicio (doble clic) para ver el constructor: canciones, anuncios, escritura y más."
        },
        "elements": {
          "title": "Elementos del culto",
          "description": "Añade canciones y reordena elementos. Esta es la herramienta principal del equipo de alabanza."
        }
      },
      "agenda": {
        "nav": {
          "title": "Agenda",
          "description": "Abre la Agenda en la barra lateral."
        },
        "create": {
          "title": "Crear un evento",
          "description": "Crea un evento y, si quieres, vincúlalo a un servicio."
        }
      },
      "finish": {
        "done": {
          "title": "Tour completado",
          "description": "¡Excelente! Puedes cerrar esta pestaña y volver a tu organización, o seguir explorando la demo."
        }
      }
    }
  },
  "layout": {
    "newVersionDesc": "Una nueva versión de Hosanna Studio está disponible.",
    "statusFolders": "{count} Carpetas",
    "statusFiles": "{count} Archivos",
    "statusTotal": "{count} Total",
    "rootLocation": "/ (Raíz)",
    "rootDirectory": "Directorio Raíz",
    "items": "elementos",
    "dragItems": "{count} elementos",
    "movedItems": "¡{count} elemento(s) movido(s) con éxito!",
    "deletedItems": "¡{count} elemento(s) eliminado(s) con éxito!",
    "moveError": "Error al mover elementos. Los cambios fueron revertidos.",
    "folderNameMismatch": "El nombre de carpeta introducido no coincide.",
    "uploadSuccess": "¡{count} archivo(s) {type} subido(s) con éxito a \"{folder}\"!",
    "uploadError": "Error al subir {count} archivo(s) {type}",
    "uploadIgnored": "Ignorado(s) {count} archivo(s) {type}",
    "uploadErrorGeneric": "Error al importar archivos.",
    "importProgressTitle": "Importando archivos",
    "importProgressSongbookTitle": "Procesando copia SongbookPro",
    "importProgressStarting": "Preparando la importación…",
    "importProgressFiles": "archivos",
    "importProgressReading": "Leyendo {name}…",
    "importProgressProcessing": "Procesando… ({done}/{total})",
    "importProgressWriting": "Guardando canciones… ({done}/{total})",
    "importProgressSongbookReadyTitle": "Copia lista",
    "importProgressSongbookReadyDesc": "Se encontraron {count} canciones. Elige las setlists y confirma la importación."
  },
  "foldersPage": {
    "dropHere": "Suelte los archivos aquí",
    "dropHereDesc": "Los archivos se importarán a \"{folder}\"",
    "loading": "Cargando explorador de archivos...",
    "noResults": "Ningún archivo o carpeta correspondiente",
    "emptyTitle": "Esta Carpeta está Vacía",
    "noResultsDesc": "Ningún elemento en \"{folder}\" coincide con \"{query}\".",
    "emptyRootDesc": "Aún no existen carpetas ni canciones en la raíz.",
    "emptyFolderDesc": "Aún no se han añadido canciones a la carpeta \"{folder}\".",
    "dragOrClick": "Arrastre y suelte archivos aquí o haga clic para subir",
    "uploading": "Preparando archivos…",
    "uploadError": "No se pudieron preparar los archivos"
  },
  "songEditor": {
    "loading": "Cargando partitura...",
    "notFoundTitle": "Canción No Encontrada",
    "notFoundDesc": "La canción solicitada no existe o fue eliminada.",
    "untitled": "Sin Título",
    "unsaved": "Cambios no guardados",
    "editorOnly": "Solo Editor",
    "split": "Dividir Pantalla",
    "previewOnly": "Solo Vista Previa",
    "chordproHelp": "Ayuda ChordPro",
    "code": "Código",
    "editorSettings": "Configuración del Editor",
    "loadingEditor": "Cargando el editor...",
    "preview": "Vista Previa",
    "readingSettings": "Ajustes de Lectura",
    "variant": "Variante de la canción",
    "defaultVariant": "Predeterminada"
  },
  "collectionsPage": {
    "edit": "Editar",
    "delete": "Eliminar",
    "songCount": {
      "one": "{count} canción",
      "other": "{count} canciones"
    },
    "deleteTitle": "Eliminar Colección",
    "deleteMessage": "¿Está seguro de que desea mover la colección \"{name}\" a la papelera? Las canciones permanecerán guardadas en la biblioteca.",
    "deletePermanentMessage": "¿Está seguro de que desea eliminar la colección \"{name}\"? Las canciones permanecerán disponibles en la biblioteca.",
    "notFoundTitle": "Colección no encontrada",
    "notFoundDesc": "La colección que buscas puede haber sido eliminada.",
    "backToCollections": "Volver a Colecciones",
    "addSongs": "Añadir Canciones",
    "viewSong": "Ver Canción",
    "removeFromCollection": "Quitar de la Colección",
    "removeSongTitle": "Quitar de la Colección",
    "removeSongMessage": "¿Desea quitar \"{title}\" de esta colección? La canción continuará guardada en la biblioteca.",
    "emptyTitle": "Esta colección aún no tiene canciones",
    "emptyDesc": "Añade canciones de tu biblioteca a esta colección para organizarlas.",
    "noSearchResultsTitle": "No se encontraron canciones coincidentes",
    "noSearchResultsDesc": "No se encontraron canciones para \"{query}\".",
    "newCollection": "Nueva Colección",
    "editCollection": "Editar Colección",
    "addToCollection": "Añadir a la Colección",
    "selectCollectionPrompt": "Seleccione la colección de destino:",
    "noCollectionsAvailable": "No se encontraron colecciones.",
    "deleteManyTitle": "Eliminar colecciones",
    "deleteManyMessage": "¿Enviar {count} colecciones a la papelera? Las canciones siguen en la biblioteca.",
    "createCollectionFirst": "Cree una colección primero para poder añadir canciones."
  },
  "songsPage": {
    "createSong": "Crear Nueva Canción",
    "subtitle": {
      "one": "Gestione su colección de cifras y partituras ({count} canción)",
      "other": "Gestione su colección de cifras y partituras ({count} canciones)"
    },
    "root": "Raíz",
    "loading": "Cargando biblioteca...",
    "loadError": "Error al cargar canciones: {error}",
    "noResults": "No se encontraron canciones",
    "noResultsDesc": "Ninguna canción coincide con esta búsqueda.",
    "emptyDesc": "Aún no hay canciones.",
    "titlePath": "Título y Ruta",
    "artist": "Artista",
    "folder": "Carpeta",
    "tags": "Etiquetas",
    "updatedAt": "Actualización",
    "actions": "Acciones",
    "openEditor": "Abrir Editor",
    "delete": "Eliminar",
    "multiSelect": "Selección Múltiple",
    "moveCount": "Mover {count} canciones",
    "deleteCount": "Eliminar {count} canciones",
    "deselect": "Deseleccionar",
    "openInEditor": "Abrir en el Editor",
    "moveSong": "Mover Canción",
    "deleteSong": "Eliminar Canción",
    "zeroSongs": "0 canciones",
    "songsWord": "canciones"
  },
  "modals": {
    "importRightsNotice": "Importa solo contenido que tengas derecho a usar. Eres responsable de obtener los permisos y licencias aplicables, incluida CCLI. Hosanna no proporciona ni licencia música.",
    "sheetMusicImport": {
      "title": "Importar Partitura",
      "progressTitle": "Leyendo partitura…",
      "readyTitle": "Partitura lista",
      "readyDesc": "Logos está leyendo tu partitura con IA.",
      "success": "{count} canción importada",
      "failed": "No se pudo importar esta partitura.",
      "saveSong": "Guardar Canción",
      "saving": "Guardando…",
      "cancel": "Cancelar Importación",
      "cancelling": "Cancelando…",
      "cancelledByUser": "Importación cancelada.",
      "cancelledTitle": "Importación cancelada",
      "errorTitle": "Error de importación",
      "processing": "Logos está leyendo tu partitura…",
      "pageCount": "{count} páginas",
      "singlePage": "1 página",
      "confidence": "{value}% de confianza",
      "warningsCount": "{count} aviso(s)",
      "duplicateWarning": "Posibles duplicados en tu biblioteca",
      "preview": "Vista previa",
      "rawEditor": "ChordPro",
      "key": "Tono",
      "tempo": "Tempo",
      "timeSignature": "Compás",
      "steps": {
        "process": "Procesar el archivo",
        "extract": "Extraer letra y acordes",
        "metadata": "Identificar metadatos",
        "verify": "Verificar y enriquecer",
        "draft": "Preparar el borrador"
      },
      "cancelReasons": {
        "not_a_song": "Esto no parece una partitura de canción.",
        "unreadable": "La imagen está demasiado borrosa u oscura para leer.",
        "blank": "La página parece estar en blanco.",
        "wrong_content": "Esto es texto, pero no una partitura de acordes o letra.",
        "multiple_unclear": "Varias canciones mezcladas sin una principal clara."
      }
    },
    "moveSongTitle": "Mover Canción \"{title}\"",
    "moveSongToFolder": "Mover Canción a Carpeta",
    "chooseDestination": "Elija la carpeta de destino para",
    "rootLevel": "Nivel Raíz (Sin carpeta)",
    "moveSong": "Mover Canción",
    "invalid": "(Inválido)",
    "batchMoveTitle": "Mover {count} Elemento(s) Seleccionado(s)",
    "chooseDestFolder": "Elija la carpeta de destino para mover",
    "folderCount": "{count} carpeta(s)",
    "songCount": "{count} canción(es)",
    "and": " y ",
    "moveItems": "Mover {count} Elemento(s)",
    "batchDeleteTitle": "Eliminar {count} Elemento(s) Seleccionado(s)",
    "aboutToDelete": "Está a punto de eliminar",
    "whatToDo": "¿Qué hacer con las canciones dentro de las carpetas seleccionadas?",
    "preserveSongs": "Preservar canciones (Mover al Nivel Raíz)",
    "preserveSongsDesc": "Elimina solo las carpetas y mueve sus canciones a la raíz sin perder datos.",
    "deletePermanently": "Eliminar permanentemente las carpetas y todas sus canciones",
    "deletePermanentlyDesc": "Acción destructiva. Elimina las carpetas y todas las canciones contenidas en ellas.",
    "safetyConfirmation": "Confirmación de Seguridad",
    "confirmDeleteIntro": "Para confirmar la eliminación de",
    "writeNameBelow": ", escriba exactamente el nombre abajo:",
    "writeToConfirm": "Escriba \"{name}\" para confirmar",
    "deleteItems": "Eliminar {count} Elemento(s)",
    "customizeFolder": "Personalizar Carpeta",
    "defaultIcon": "Icono Predeterminado",
    "restoreDefaults": "Restaurar predeterminados",
    "highlightColor": "Color de Resalte",
    "iconCount": "Icono ({count})",
    "searchIcons": "Buscar...",
    "noIconFound": "Ningún icono encontrado para \"{query}\"",
    "saving": "Guardando...",
    "thirdPartyProvidersTitle": "Importar Acordes & Proveedores de Terceros",
    "tabOnline": "Enlace Online",
    "tabRawText": "Texto de Acordes",
    "pasteLink": "Pegue el enlace directo de la página de acordes de un proveedor compatible.",
    "songLink": "Enlace de la Canción / Acordes",
    "pleaseEnterLink": "Por favor, introduzca un enlace de acordes válido.",
    "pleaseEnterValidLink": "Por favor, introduzca un enlace de un proveedor compatible ({providers}).",
    "errorGetCifra": "Error al obtener los acordes: {error}",
    "cifraNotFound": "Acordes no encontrados.",
    "unexpectedError": "Ocurrió un error inesperado al importar los acordes.",
    "importing": "Importando...",
    "importCifra": "Importar Acordes",
    "confirmKeyword": "ELIMINAR",
    "showChordProOnlyLabel": "Solo mostrar ChordPro",
    "showChordProOnlyHint": "Omite guardar la canción y solo genera el texto ChordPro para copiar",
    "chordProPreviewHint": "Aquí está el ChordPro generado. Cópialo donde lo necesites.",
    "generateChordPro": "Generar ChordPro",
    "copyChordPro": "Copiar ChordPro",
    "copied": "¡Copiado!",
    "copyFailed": "No se pudo copiar al portapapeles",
    "rawTextDesc": "Pega el texto con los acordes sobre la letra. Se convertirá al formato ChordPro.",
    "rawTextLabel": "Texto de la Cifra (Acordes y Letra)",
    "songTitle": "Título de la Canción",
    "songTitlePlaceholder": "ej: Salvador Maravilloso",
    "artist": "Artista",
    "artistPlaceholder": "ej: Diante do Trono",
    "pleaseEnterText": "Por favor, introduzca o pegue el texto de la cifra.",
    "pleaseEnterSongTitle": "Por favor, introduzca el título de la canción.",
    "supportedProviders": "Proveedores Compatibles",
    "backToEdit": "Volver a Edición",
    "songbookImport": {
      "title": "Importar copia SongbookPro",
      "description": "Importando “{source}” ({songs} canciones).",
      "foldersAlwaysDesc": "Cada setlist seleccionada crea una carpeta. Cada canción va a la carpeta de su primera setlist (p. ej. [6, …]).",
      "alsoCollections": "También crear colecciones",
      "alsoCollectionsDesc": "Además de las carpetas, crea una colección por setlist y asocia cada canción a todas las setlists en las que aparece.",
      "setlistsLegend": "Setlists a importar",
      "selectAll": "Seleccionar todas",
      "selectNone": "Limpiar",
      "songCount": "{count} canciones",
      "noSetlists": "No se encontraron setlists en esta copia.",
      "importAction": "Importar {count} canciones",
      "importing": "Importando…",
      "progressLabel": "Progreso",
      "success": "Se importaron {count} canciones de SongbookPro.",
      "parseError": "No se pudo leer la copia de SongbookPro."
    },
    "hosannaExportImport": {
      "exportSuccessToast": "Exportación descargada ({songs} canción(es))."
    }
  },
  "explorer": {
    "contextMenu": {
      "rootDirectory": "Directorio Raíz",
      "options": "Opciones",
      "newFolder": "Nueva Carpeta",
      "newSong": "Nueva Canción",
      "uploadFiles": "Subir Archivos",
      "refreshView": "Actualizar Vista",
      "multiSelect": "Selección Múltiple",
      "printSongsCount": "Imprimir {count} canción(es)",
      "printFoldersCount": "Imprimir {count} Carpetas",
      "moveItemsCount": "Mover {count} elementos",
      "deleteItemsCount": "Eliminar {count} elementos",
      "deselect": "Deseleccionar",
      "openFolder": "Abrir Carpeta",
      "customizeFolder": "Personalizar Carpeta",
      "renameFolder": "Renombrar Carpeta",
      "moveFolder": "Mover Carpeta",
      "printFolder": "Imprimir Carpeta",
      "deleteFolder": "Eliminar Carpeta",
      "openEditSong": "Abrir / Editar Canción",
      "moveSong": "Mover Canción",
      "addToCollection": "Añadir a la Colección",
      "addToCollectionCount": "Añadir {count} a la Colección",
      "printSong": "Imprimir Canción",
      "exportSelection": "Exportar selección",
      "exportItem": "Exportar (.json)",
      "deleteSong": "Eliminar Canción"
    },
    "modals": {
      "createSongInFolder": "Crear Nueva Canción en \"{folder}\"",
      "createSongInRoot": "Crear Nueva Canción en la Raíz",
      "createServiceTitle": "Crear Plan de Culto",
      "createFolderInFolder": "Crear Carpeta dentro de \"{folder}\"",
      "createFolderInRoot": "Crear Nueva Carpeta en la Raíz",
      "renameFolderTitle": "Renombrar Carpeta \"{folder}\"",
      "updateFolderName": "Actualizar Nombre de Carpeta",
      "moveFolderTitle": "Mover Carpeta \"{folder}\"",
      "selectDestFolder": "Seleccione una nueva carpeta de destino para",
      "rootTopLevel": "Directorio Raíz (Nivel Superior)",
      "moveFolderBtn": "Mover Carpeta",
      "deleteFolderTitle": "Eliminar Carpeta \"{folder}\"",
      "selectDeleteFolderOption": "Seleccione cómo manejar el contenido dentro de esta carpeta:",
      "moveContentsToRoot": "Mover Contenidos a la Raíz (Recomendado)",
      "moveContentsToRootDesc": "Mantiene las cifras de canciones en la biblioteca sin categoría de carpeta.",
      "deleteFolderAndContents": "Eliminar carpeta y todo el contenido dentro",
      "deleteFolderAndContentsDesc": "Elimina permanentemente la carpeta Y todos los archivos de canciones y subcarpetas y su contenido.",
      "additionalSecurity": "Confirmación Adicional de Seguridad",
      "deleteFolderIrreversible": "Esta acción es irreversible. Para confirmar la eliminación permanente de la carpeta y todas sus canciones, escriba el nombre de la carpeta",
      "writeToConfirm": "Escriba \"{name}\" para confirmar",
      "confirmDelete": "Confirmar Eliminación",
      "emptyFolderDelete": "Eliminar carpeta",
      "emptyFolderDeleteDesc": "La carpeta está vacía y será eliminada",
      "deleteSongTitle": "Eliminar Canción \"{title}\"",
      "deleteSongWarning": "¿Está seguro de que desea eliminar permanentemente \"{title}\"? Esto también lo eliminará de cualquier culto programado.",
      "deleteSongBtn": "Eliminar Canción",
      "filterTitle": "Filtros Avanzados de Búsqueda",
      "searchScope": "Ámbito de búsqueda:",
      "categoryTag": "Categoría / Etiqueta",
      "clearFilters": "Limpiar Filtros",
      "applyFilters": "Aplicar Filtros"
    }
  },
  "misc": {
    "editorSettings": {
      "title": "Configuración del Editor",
      "resetTitle": "Restablecer valores",
      "theme": "Tema",
      "fontSize": "Tamaño de Fuente ({size}px)",
      "wordWrap": "Ajuste de Línea",
      "wordWrapDesc": "Ajusta el texto al ancho del editor sin desplazamiento horizontal.",
      "showLineNumbers": "Mostrar Números de Línea",
      "showLineNumbersDesc": "Muestra la numeración de líneas en el margen izquierdo del editor.",
      "themes": {
        "textmate": "Textmate (claro)",
        "github": "GitHub (claro)",
        "tomorrow": "Tomorrow (claro)",
        "solarized_light": "Solarized Light (claro)",
        "monokai": "Monokai (oscuro)",
        "dracula": "Dracula (oscuro)",
        "tomorrow_night": "Tomorrow Night (oscuro)",
        "solarized_dark": "Solarized Dark (oscuro)"
      }
    },
    "syncStatus": {
      "orgRequiredBanner": "Tu sesión no tiene una organización activa. Selecciona tu organización para reanudar la sincronización.",
      "selectOrganizationBtn": "Seleccionar organización"
    },
    "help": {
      "title": "Guía Rápida del Editor",
      "smartSnippets": "Snippets Inteligentes",
      "tipTitle": "Consejo de autocompletado:",
      "tipDesc": "Al insertar un snippet, el texto temporal queda seleccionado. Simplemente escriba encima. ¡Presione <key>TAB</key> nuevamente para saltar al siguiente campo!",
      "shortcutsTitle": "Atajos de Teclado",
      "shortcutsDesc": "Acelere la edición y navegación sin quitar las manos del teclado."
    }
  },
  "analytics": {
    "title": "Analíticas",
    "desc": "Uso, setlist y salud de la biblioteca.",
    "tabs": {
      "usage": "Uso",
      "setlist": "Setlist",
      "libraryHealth": "Salud de la Biblioteca"
    },
    "usage": {
      "title": "Uso",
      "desc": "Recuentos de esta organización.",
      "usedOf": "{used} de {limit}",
      "trialUntil": "Prueba hasta {date}",
      "planStatus": {
        "active": "Activo",
        "trialing": "Periodo de Prueba",
        "none": "Sin suscripción activa"
      },
      "resources": {
        "songs": "Canciones",
        "members": "Miembros",
        "services": "Cultos",
        "events": "Eventos",
        "collections": "Colecciones",
        "folders": "Carpetas",
        "storage": "Almacenamiento local"
      },
      "sections": {
        "library": "Biblioteca",
        "workspace": "Espacio de trabajo",
        "services": "Cultos",
        "agenda": "Agenda y papelera"
      },
      "details": {
        "songs": "Canciones en la biblioteca",
        "folders": "Carpetas",
        "collections": "Colecciones",
        "uniqueTags": "Etiquetas únicas",
        "estimatedData": "Tamaño estimado de datos",
        "estimatedDataHint": "Tamaño aproximado de los documentos sincronizados en este dispositivo",
        "members": "Miembros",
        "pendingInvites": "Invitaciones pendientes",
        "roleCount": "{role}",
        "servicesTotal": "Cultos totales",
        "servicesActive": "Activos",
        "servicesArchived": "Archivados",
        "eventsTotal": "Eventos totales",
        "eventsUpcoming": "Próximos",
        "eventsPast": "Pasados",
        "trash": "Elementos en la papelera"
      }
    },
    "setlist": {
      "title": "Setlist",
      "desc": "Historial de uso desde tus planes de culto.",
      "statPlayed": "Canciones tocadas",
      "statNever": "Nunca tocadas",
      "statTotalPlays": "Usos totales",
      "statServices": "Cultos analizados",
      "plays": "{count}×",
      "neverPlayed": "Nunca tocada",
      "playedToday": "Tocada hoy",
      "playedYesterday": "Tocada ayer",
      "daysAgo": "hace {count} d · {date}",
      "upcoming": "{count} próximo(s)",
      "searchPlaceholder": "Buscar canciones…",
      "allSongs": "Todas las canciones",
      "allSongsDesc": "Recuento de usos en cultos pasados.",
      "noMatch": "Ninguna canción coincide con la búsqueda.",
      "emptyPlays": "Aún no se han usado canciones en cultos.",
      "emptyRecent": "Ninguna canción tocada en las últimas dos semanas.",
      "emptyOverdue": "Ninguna canción sin uso durante 28+ días.",
      "emptyNever": "Todas las canciones han aparecido en un culto.",
      "sort": {
        "frequency": "Frecuencia",
        "lastPlayed": "Última vez",
        "title": "Título"
      },
      "sections": {
        "mostPlayed": "Más tocadas",
        "mostPlayedDesc": "Canciones que aparecen con más frecuencia en tus setlists.",
        "recent": "Recientes",
        "recentDesc": "Usadas en un culto en los últimos 14 días.",
        "overdue": "Sin uso 28+ días",
        "overdueDesc": "Ya tocadas, sin uso durante 28+ días.",
        "never": "Nunca tocadas",
        "neverDesc": "Canciones aún no usadas en un culto.",
        "rarely": "Menos tocadas",
        "rarelyDesc": "Canciones con menos usos."
      }
    },
    "libraryHealth": {
      "title": "Salud de la Biblioteca",
      "desc": "Completitud de las canciones según los criterios de puntuación.",
      "healthLabel": "Salud",
      "statSongs": "Canciones",
      "statHealthy": "Completas",
      "statIssues": "Con problemas",
      "issuesTitle": "Problemas por categoría",
      "issuesDesc": "Abre un problema para editar la canción afectada.",
      "affectedCount": "{count} canción(es) afectada(s)",
      "allHealthyTitle": "Sin problemas de puntuación",
      "allHealthyDesc": "Todas las canciones cumplen los criterios.",
      "autoFix": "Corregir",
      "autoFixAll": "Corregir todos",
      "autoFixableCount": "{count} corregible(s)",
      "autoFixSuccess": "{count} canción(es) corregida(s) automáticamente.",
      "autoFixNone": "Nada que corregir automáticamente.",
      "autoFixError": "Error al aplicar correcciones automáticas.",
      "criteria": {
        "errors": "Errores de análisis ChordPro",
        "sections": "Sin secciones de verso",
        "chords": "Sin acordes",
        "title": "Título faltante",
        "artist": "Artista faltante",
        "key": "Tonalidad faltante",
        "tempo": "Tempo faltante",
        "songNumber": "Número de canción faltante",
        "youtube": "Enlace de YouTube faltante",
        "duration": "Duración faltante"
      }
    }
  }
};
