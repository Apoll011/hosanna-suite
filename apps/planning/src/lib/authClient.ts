import { createHosannaAuthClient } from "@hosanna/auth/client";
import { getAuthOrigin } from "./authOrigin";

export const authClient = createHosannaAuthClient({ baseURL: getAuthOrigin() });
