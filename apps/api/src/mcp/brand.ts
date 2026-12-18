// SPDX-License-Identifier: AGPL-3.0-only

export const MCP_BRAND = {
  name: "Hosanna",
  tagline: "A calmer workspace for planning worship.",
  description:
    "Hosanna helps churches care for their music library and plan services, agendas, responsibilities, and availability with clear human oversight.",
  website: "https://hosanna.live",
  accentColor: "#0284c7",
  logo: {
    url: "https://hosanna.live/assets/hosanna-logo.webp",
    alt: "Hosanna logo",
    format: "webp",
  },
  surfaces: ["mcp", "studio", "planning", "auth"],
  principles: [
    "Keep ministry and people ahead of engagement metrics.",
    "Assist human decisions; never imply that AI approval is human approval.",
    "Protect organization data with explicit permissions and organization scope.",
    "Prefer drafts and previews before persistent changes.",
    "Be honest about unavailable tools, unsupported features, and partial results.",
  ],
} as const;
