// SPDX-License-Identifier: AGPL-3.0-only
/**
 * pt-PT: canonical locale (source of truth).
 * All other locales must mirror this key structure exactly.
 */
const ptPT = {
  // ── errors / middleware ─────────────────────────────────────────────────
  error: {
    route_not_found: "Nenhuma rota corresponde a {{method}} {{path}}",
    resource_not_found: "O recurso não existe.",
    duplicate_resource: "Já existe um recurso com este valor único.",
    internal_error: "Ocorreu um erro inesperado.",
    validation_failed: "Validação do pedido falhou.",
    unauthenticated: "Não autenticado",
    missing_permission: "Permissão insuficiente",
    forbidden_default: "Não tem permissão para executar esta ação.",
    unauthorized_session: "Sessão de autenticação inválida ou ausente.",
    workspace_required: "É necessário um contexto de workspace/organização ativo.",
    subscription_required:
      "A organização não tem uma subscrição ativa nem um período de avaliação em curso. Só é permitida a leitura.",
    rate_limit_exceeded: "Demasiados pedidos. Por favor, tente novamente mais tarde.",
  },

  // ── conflict / optimistic concurrency ──────────────────────────────────
  conflict: {
    default: "O recurso foi modificado por outra pessoa. Recarregue e tente novamente.",
    song: "Esta música foi modificada por outra pessoa desde a última vez que a carregou.",
    folder: "Esta pasta foi modificada por outra pessoa desde a última vez que a carregou.",
    service: "Este culto foi modificado por outra pessoa desde a última vez que o carregou.",
    responsibility:
      "Esta responsabilidade foi modificada por outra pessoa desde a última vez que a carregou.",
    availability:
      "Esta disponibilidade foi modificada por outra pessoa desde a última vez que a carregou.",
  },

  // ── songs ───────────────────────────────────────────────────────────────
  song: {
    not_found: "A música não existe.",
    unknown_artist: "Artista Desconhecido",
    varios: "Vários",
  },

  // ── folders ─────────────────────────────────────────────────────────────
  folder: {
    not_found: "A pasta não existe.",
    deleted: "Pasta eliminada",
  },

  // ── services ────────────────────────────────────────────────────────────
  service: {
    not_found: "O culto não existe.",
  },

  responsibility: {
    not_found: "A responsabilidade não existe.",
  },

  agenda: {
    not_a_member: "Não pertence a esta organização.",
  },

  availability: {
    not_found: "O bloqueio de disponibilidade não existe.",
    member_not_found: "Esse membro não pertence a esta organização.",
    not_a_member: "Não pertence a esta organização.",
    forbidden: "Não tem permissão para gerir a disponibilidade deste membro.",
    invalid_range: "A data de fim tem de ser igual ou posterior à data de início.",
  },

  calendar: {
    subscription_not_found: "Não tem uma subscrição de calendário ativa.",
  },

  // ── service notes ───────────────────────────────────────────────────────
  note: {
    not_found: "A nota não existe.",
    element_not_found: "O elemento do culto não existe.",
    forbidden: "Só o autor pode alterar esta nota.",
  },

  // ── backup ──────────────────────────────────────────────────────────────
  backup: {
    restored_successfully: "Backup restaurado com sucesso",
    invalid_file: "Ficheiro de backup inválido ou corrompido.",
    missing_arrays: "O ficheiro de backup não contém os arrays esperados.",
  },

  // ── notifications ───────────────────────────────────────────────────────
  notification: {
    new_member_title: "Um novo membro entrou!",
    new_member_description: "{{name}} agora faz parte da organização",
    folder_deleted_title: "Pasta eliminada com todo o seu conteúdo",
    folder_deleted_description:
      "{{songs}} música(s) e {{folders}} sub-pasta(s) foram removidas permanentemente.",
    backup_restored_title: "Backup restaurado: todos os dados substituídos",
    backup_restored_description:
      "Uma restauração completa importou {{folders}} pasta(s), {{songs}} música(s) e {{services}} culto(s).",
    trial_started_title: "Período de avaliação iniciado",
    trial_started_description:
      "O teu período de avaliação gratuito começou. Desfruta de todas as funcionalidades do Hosanna!",
    trial_ended_title: "Período de avaliação terminou",
    trial_ended_description:
      "O teu período de avaliação terminou e a tua subscrição está agora ativa.",
    trial_expired_title: "Período de avaliação expirou",
    trial_expired_description:
      "O teu período de avaliação expirou sem pagamento. Renova a tua subscrição para continuar a ter acesso.",
    subscribed_title: "Subscrição ativa",
    subscribed_description: "A tua subscrição ao plano {{plan}} está agora ativa.",
    canceled_title: "Subscrição cancelada",
    canceled_description:
      "A tua subscrição foi cancelada. O acesso continuará disponível até ao fim do período faturado.",
    agenda_reminder_title: "Evento próximo",
    agenda_reminder_tomorrow: "Amanhã tens",
    agenda_reminder_in_days: "Em {{days}} dias tens",
    assignment_requested_title: "Nova atribuição de responsabilidade",
    assignment_requested_description: "{{responsibility}} aguarda a tua resposta para {{event}}.",
    assignment_accepted_title: "Atribuição aceite",
    assignment_accepted_description: "{{name}} aceitou {{responsibility}} para {{event}}.",
    assignment_declined_title: "Atribuição recusada",
    assignment_declined_description: "{{name}} recusou {{responsibility}} para {{event}}.",
  },
} as const;

type DeepWriteable<T> = {
  [K in keyof T]: T[K] extends object ? DeepWriteable<T[K]> : string;
};
export type I18nKeys = DeepWriteable<typeof ptPT>;
export default ptPT;
