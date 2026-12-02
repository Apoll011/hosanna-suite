import { getInteractiveOnboardingRole } from "./interactiveSession";

export interface DemoSessionUser {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  createdAt: Date;
  updatedAt: Date;
  role: string;
  image?: string;
}

export interface DemoOrganizationMember {
  id: string;
  organizationId: string;
  role: string;
  createdAt: Date;
  userId: string;
  user: {
    id: string;
    email: string;
    name: string;
    image?: string;
  };
}

export interface DemoOrganization {
  id: string;
  name: string;
  slug: string;
  createdAt: Date;
  logo: string | null;
  metadata: Record<string, unknown>;
  members: DemoOrganizationMember[];
}

const demoDate = new Date("2024-01-01T00:00:00.000Z");

export function getDemoUser(role = getInteractiveOnboardingRole()): DemoSessionUser {
  return {
    id: "demo-user-id",
    name: "Demo User",
    email: "demo@hosana.app",
    emailVerified: true,
    createdAt: demoDate,
    updatedAt: demoDate,
    role,
  };
}

export function getDemoOrganization(role = getInteractiveOnboardingRole()): DemoOrganization {
  return {
    id: "demo-org-id",
    name: "Igreja Demo",
    slug: "hosanna-demo",
    createdAt: demoDate,
    logo: null,
    metadata: {
      description: "Demo Organization",
      shortName: "Demo",
      settings: {
        general: {
          locale: "pt",
          timezone: "America/Sao_Paulo",
          weekStartsOn: 0,
        },
        services: {
          defaultDurations: { sermon: 45, song: 5 },
          usualStartTime: "10:00",
          showNotes: true,
          showServiceDuration: true,
          autoSave: true,
        },
        agenda: {
          responsibilityCategories: [
            { id: "leader", label: "Louvor", icon: "music", color: "violet" },
            { id: "preacher", label: "Pregação", icon: "mic", color: "amber" },
            { id: "sound", label: "Som", icon: "volume", color: "sky" },
            { id: "projection", label: "Projeção", icon: "monitor", color: "emerald" },
            { id: "welcome", label: "Recepção", icon: "heart", color: "rose" },
          ],
        },
        appearance: {
          accentColor: "#6750A4",
          showBranding: true,
        },
      },
    },
    members: [
      {
        id: "demo-member-id",
        organizationId: "demo-org-id",
        role,
        createdAt: demoDate,
        userId: "demo-user-id",
        user: {
          id: "demo-user-id",
          email: "demo@hosana.app",
          name: "Demo User",
        },
      },
      {
        id: "demo-member-2",
        organizationId: "demo-org-id",
        role: "org.member,music.editor",
        createdAt: demoDate,
        userId: "demo-user-2",
        user: {
          id: "demo-user-2",
          email: "worship@hosana.app",
          name: "Maria Santos",
        },
      },
      {
        id: "demo-member-3",
        organizationId: "demo-org-id",
        role: "org.member,music.contributor",
        createdAt: demoDate,
        userId: "demo-user-3",
        user: {
          id: "demo-user-3",
          email: "musician@hosana.app",
          name: "João Silva",
        },
      },
    ],
  };
}
