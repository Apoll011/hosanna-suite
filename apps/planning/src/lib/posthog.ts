export const posthog = {
  reset() {},
};

export function track(_event: string, _properties?: Record<string, unknown>) {}

export function identify(_id: string, _properties?: Record<string, unknown>) {}

export function captureException(_error: unknown, _properties?: Record<string, unknown>) {}
