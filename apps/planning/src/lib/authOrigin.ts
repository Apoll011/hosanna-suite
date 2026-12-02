export function getAuthOrigin(): string {
  const configured = import.meta.env.VITE_AUTH_URL?.trim();
  return (configured || "https://auth.hosanna.live").replace(/\/+$/, "");
}
