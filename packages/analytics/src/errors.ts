// SPDX-License-Identifier: AGPL-3.0-only
export interface FormattedErrorDetails {
  message: string;
  name?: string;
  stack?: string;
  digest?: string;
  [key: string]: unknown;
}

export function formatError(
  error: unknown,
  extraProps?: Record<string, unknown>,
): {
  errorInstance: Error;
  properties: FormattedErrorDetails;
} {
  const properties: FormattedErrorDetails = {
    message: "Unknown error",
    ...extraProps,
  };

  if (error instanceof Error) {
    properties.message = error.message;
    properties.name = error.name;
    properties.stack = error.stack;

    const withDigest = error as Error & { digest?: string };
    if (typeof withDigest.digest === "string") {
      properties.digest = withDigest.digest;
    }

    return { errorInstance: error, properties };
  }

  if (typeof error === "string") {
    properties.message = error;
    return { errorInstance: new Error(error), properties };
  }

  if (typeof error === "object" && error !== null) {
    const { message, name, digest, ...rest } = error as Record<string, unknown>;
    Object.assign(properties, rest);
    if (typeof message === "string") properties.message = message;
    if (typeof name === "string") properties.name = name;
    if (typeof digest === "string") properties.digest = digest;
    return { errorInstance: new Error(properties.message), properties };
  }

  properties.message = String(error);
  return { errorInstance: new Error(properties.message), properties };
}
