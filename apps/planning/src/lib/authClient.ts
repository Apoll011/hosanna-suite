import { createHosannaAuthClient, getAuthAppUrl } from "@hosanna/auth/client";

export const authClient = createHosannaAuthClient({ baseURL: getAuthAppUrl() });
