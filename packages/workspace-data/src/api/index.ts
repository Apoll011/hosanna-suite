// SPDX-License-Identifier: AGPL-3.0-only
export { ApiClient, ApiError, unwrapApiResult } from "./client";
export {
  aiApi,
  type AiChatContext,
  type AiConfirmAction,
  type AiProvider,
  type AiSettingsPublic,
  type AiUiMessage,
} from "./ai";
export {
  availabilityApi,
  type AvailabilityBlockoutInput,
  type AvailabilityBlockoutUpdate,
  type AvailabilitySettingsInput,
} from "./availability";
export {
  assignmentRequestsApi,
  type AssignmentRequest,
  type AssignmentRequestStatus,
} from "./assignmentRequests";
export { foldersApi } from "./folders";
export {
  notificationsApi,
  type CreateNotificationInput,
  type CreateNotificationResult,
  type NotificationChannel,
  type NotificationFcmMessage,
  type NotificationRecipientInput,
  type NotificationType,
  type SendNotificationsInput,
  type SendNotificationsResult,
} from "./notifications";
export { configureApiClient, getApiClient } from "./http";
export {
  responsibilitiesApi,
  type ResponsibilityDefinitionInput,
  type ResponsibilityDefinitionUpdate,
} from "./responsibilities";
export { servicesApi } from "./services";
export { parseSong, songsApi } from "./songs";
export { syncApi } from "./sync";
export { youtubeApi, type YouTubeDurationResponse } from "./youtube";
