// SPDX-License-Identifier: AGPL-3.0-only
import { links } from "@/config/links";

export const productIds = [
  "account",
  "music",
  "planning",
  "presenter",
  "community",
  "finance",
] as const;
export type ProductId = (typeof productIds)[number];
export type ProductStatus = "live" | "soon";
export type ProductGroup = "platform" | "worship" | "operations" | "people" | "stewardship";

export type Product = {
  id: ProductId;
  status: ProductStatus;
  group: ProductGroup;
  mark: string;
  /** CSS variable holding the app accent, defined in styles.css. */
  accent: string;
  tint: string;
  homeUrl: string | null;
  demoUrl: string | null;
  related: readonly ProductId[];
};

export const products: readonly Product[] = [
  {
    id: "account",
    status: "live",
    group: "platform",
    mark: "/product-marks/account.webp",
    accent: "var(--app-account)",
    tint: "var(--app-account-tint)",
    homeUrl: links.account,
    demoUrl: null,
    related: ["music", "planning"],
  },
  {
    id: "music",
    status: "live",
    group: "worship",
    mark: "/product-marks/music.webp",
    accent: "var(--app-music)",
    tint: "var(--app-music-tint)",
    homeUrl: links.music,
    demoUrl: links.musicDemo,
    related: ["planning", "presenter"],
  },
  {
    id: "planning",
    status: "live",
    group: "operations",
    mark: "/product-marks/planning.webp",
    accent: "var(--app-planning)",
    tint: "var(--app-planning-tint)",
    homeUrl: links.planning,
    demoUrl: links.planningDemo,
    related: ["music", "presenter"],
  },
  {
    id: "presenter",
    status: "soon",
    group: "worship",
    mark: "/product-marks/presenter.webp",
    accent: "var(--app-presenter)",
    tint: "var(--app-presenter-tint)",
    homeUrl: null,
    demoUrl: null,
    related: ["music", "planning"],
  },
  {
    id: "community",
    status: "soon",
    group: "people",
    mark: "/product-marks/community.webp",
    accent: "var(--app-community)",
    tint: "var(--app-community-tint)",
    homeUrl: null,
    demoUrl: null,
    related: ["planning", "account"],
  },
  {
    id: "finance",
    status: "soon",
    group: "stewardship",
    mark: "/product-marks/finance.webp",
    accent: "var(--app-finance)",
    tint: "var(--app-finance-tint)",
    homeUrl: null,
    demoUrl: null,
    related: ["community", "account"],
  },
];

export const studioLogo = "/studio-logo-icon.png";

export const groupOrder: readonly ProductGroup[] = [
  "platform",
  "worship",
  "operations",
  "people",
  "stewardship",
];

export function getProduct(id: string): Product | undefined {
  return products.find((p) => p.id === id);
}

export function isProductId(id: string): id is ProductId {
  return productIds.some((p) => p === id);
}

export const roleIds = [
  "worship",
  "leadership",
  "administrators",
  "presentation",
  "finance",
] as const;
export type RoleId = (typeof roleIds)[number];
export const roleApps: Record<RoleId, readonly ProductId[]> = {
  worship: ["music", "planning"],
  leadership: ["account", "planning", "community"],
  administrators: ["planning", "account", "community"],
  presentation: ["presenter", "music", "planning"],
  finance: ["finance", "account"],
};
export function isRoleId(id: string): id is RoleId {
  return roleIds.some((r) => r === id);
}
