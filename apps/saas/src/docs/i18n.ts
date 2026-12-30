// SPDX-License-Identifier: AGPL-3.0-only
import { useLang } from "@/i18n";
import type { Locale } from "@/i18n";

const labels = {
  en: {
    eyebrow: "Hosanna documentation",
    title: "Documentation",
    subtitle:
      "Practical guides for writing charts, planning services and organising the church library. Start with ChordPro.",
    metaTitleSuffix: "Hosanna Docs",
    metaDescription:
      "Hosanna documentation: guides on ChordPro, charts, keys, capo, shortcuts, validation, library, import and export.",
    allDocs: "Documentation",
    topicNav: "Documentation topics",
    inThisPage: "On this page",
    topicCount: "{count} topics",
    sectionCount: "{count} sections",
    directiveCount: "{count} directives",
    openTopic: "Open documentation",
    updated: "Updated {date}",
    readTime: "{count} min read",
    moreComing: "More documentation on the way",
    moreComingDesc:
      "The docs model is ready for new topics: service planning, collections, offline sync and chart import.",
    backToDocs: "Back to documentation",
    previous: "Previous",
    next: "Next",
    copy: "Copy",
    copied: "Copied",
    directive: "Directive",
    syntax: "Syntax",
    validValues: "Values",
    example: "Example",
    description: "Description",
    aliases: "Aliases",
    music: "Music",
    product: "Product",
    notFoundTitle: "Documentation not found",
    notFoundDesc:
      "This topic does not exist yet or has moved. Go back to the documentation to see what is available.",
    exclusiveHosanna: "Hosanna Exclusive",
  },
  pt: {
    eyebrow: "Documentação Hosanna",
    title: "Documentação",
    subtitle:
      "Guias práticos para escrever cifras, planear cultos e organizar a biblioteca da igreja. Comece pelo ChordPro.",
    metaTitleSuffix: "Documentação Hosanna",
    metaDescription:
      "Documentação Hosanna: guias sobre ChordPro, cifras, tons, capo, atalhos, validação, biblioteca, importação e exportação.",
    allDocs: "Documentação",
    topicNav: "Tópicos da documentação",
    inThisPage: "Nesta página",
    topicCount: "{count} tópicos",
    sectionCount: "{count} secções",
    directiveCount: "{count} diretivas",
    openTopic: "Abrir documentação",
    updated: "Atualizado em {date}",
    readTime: "{count} min de leitura",
    moreComing: "Mais documentação a caminho",
    moreComingDesc:
      "A documentação está preparada para novos tópicos: planeamento de cultos, coletâneas, sincronização offline e importação de cifras.",
    backToDocs: "Voltar à documentação",
    previous: "Anterior",
    next: "Seguinte",
    copy: "Copiar",
    copied: "Copiado",
    directive: "Diretiva",
    syntax: "Sintaxe",
    validValues: "Valores",
    example: "Exemplo",
    description: "Descrição",
    aliases: "Aliases",
    music: "Música",
    product: "Produto",
    notFoundTitle: "Documentação não encontrada",
    notFoundDesc:
      "Este tópico ainda não existe ou foi movido. Volte à documentação para ver o que está disponível.",
    exclusiveHosanna: "Exclusivo Hosanna",
  },
  es: {
    eyebrow: "Documentación de Hosanna",
    title: "Documentación",
    subtitle:
      "Guías prácticas para escribir cifrados, planificar servicios y organizar la biblioteca de la iglesia. Empieza por ChordPro.",
    metaTitleSuffix: "Documentación Hosanna",
    metaDescription:
      "Documentación de Hosanna: guías sobre ChordPro, cifrados, tonos, cejilla, atajos, validación, biblioteca, importación y exportación.",
    allDocs: "Documentación",
    topicNav: "Temas de documentación",
    inThisPage: "En esta página",
    topicCount: "{count} temas",
    sectionCount: "{count} secciones",
    directiveCount: "{count} directivas",
    openTopic: "Abrir documentación",
    updated: "Actualizado: {date}",
    readTime: "{count} min de lectura",
    moreComing: "Próximamente más documentación",
    moreComingDesc:
      "La documentación está preparada para nuevos temas: planificación de servicios, colecciones, sincronización sin conexión e importación de cifrados.",
    backToDocs: "Volver a la documentación",
    previous: "Anterior",
    next: "Siguiente",
    copy: "Copiar",
    copied: "Copiado",
    directive: "Directiva",
    syntax: "Sintaxis",
    validValues: "Valores",
    example: "Ejemplo",
    description: "Descripción",
    aliases: "Alias",
    music: "Música",
    product: "Producto",
    notFoundTitle: "Documentación no encontrada",
    notFoundDesc:
      "Este tema aún no existe o se ha movido. Vuelve a la documentación para ver lo que está disponible.",
    exclusiveHosanna: "Exclusivo de Hosanna",
  },
} as const satisfies Record<Locale, Record<string, string>>;

export function useDocsI18n() {
  const language = useLang();

  return {
    language,
    t: (key: string, values?: Record<string, string | number>) => {
      const shortKey = key.startsWith("docs.") ? key.slice(5) : key;
      const current: Record<string, string> = labels[language];
      const english: Record<string, string> = labels.en;
      const value = current[shortKey] ?? english[shortKey] ?? key;
      return values
        ? value.replace(/\{(\w+)\}/g, (match: string, name: string) =>
            String(values[name] ?? match),
          )
        : value;
    },
  };
}
