// SPDX-License-Identifier: AGPL-3.0-only
const authUrl = (
  import.meta.env.VITE_DASHBOARD_URL?.trim() ||
  import.meta.env.VITE_AUTH_URL?.trim() ||
  "https://auth.hosanna.live"
).replace(/\/+$/, "");

/** Every outside destination the site links to. Coming-soon apps have none on purpose. */
export const links = {
  site: "https://hosanna.live",
  blog: "https://blog.hosanna.live",
  instagram: "https://www.instagram.com/hosanna.songbook",
  account: authUrl,
  signIn: `${authUrl}/login`,
  getStarted: `${authUrl}/new`,
  music: "https://studio.hosanna.live",
  musicDemo: "https://studio.hosanna.live/demo?keep=1",
  planning: "https://planning.hosanna.live",
  planningDemo: "https://planning.hosanna.live/demo?keep=1",
  musicDownload: "https://play.google.com/store/apps/details?id=live.hosanna.music",
  githubApp: "https://github.com/Apoll011/Hosanna",
  githubSuite: "https://github.com/Apoll011/hosanna-suite",
  goFundMe: "https://www.gofundme.com/f/ajudenos-a-levar-o-hosanna-a-igrejas-de-todo-o-mundo",
  contactEmail: "hosanna.songbook@gmail.com",
} as const;
