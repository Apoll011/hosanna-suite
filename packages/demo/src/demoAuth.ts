import { getInteractiveOnboardingRole } from "./interactiveSession";
import {
  DEMO_ORGANIZATION_ID,
  DEMO_ORGANIZATION_SLUG,
  DEMO_PEOPLE,
  DEMO_PRIMARY_MEMBER_ID,
  DEMO_PRIMARY_USER_ID,
  DEMO_TEAMS,
  type DemoTeam,
} from "./people";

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
  teamId?: string;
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
  teams: DemoTeam[];
  members: DemoOrganizationMember[];
}

const demoDate = new Date("2024-01-01T00:00:00.000Z");

export function getDemoUser(role = getInteractiveOnboardingRole()): DemoSessionUser {
  const primary = DEMO_PEOPLE[0]!;
  return {
    id: DEMO_PRIMARY_USER_ID,
    name: primary.name,
    email: primary.email,
    emailVerified: true,
    createdAt: demoDate,
    updatedAt: demoDate,
    role,
  };
}

export function getDemoOrganization(role = getInteractiveOnboardingRole()): DemoOrganization {
  return {
    id: DEMO_ORGANIZATION_ID,
    name: "Igreja Demonstração",
    slug: DEMO_ORGANIZATION_SLUG,
    createdAt: demoDate,
    logo: null,
    metadata: {
      description: "Ambiente de demonstração do Hosanna",
      shortName: "Demonstração",
      settings: {
        general: {
          locale: "pt",
          timezone: "America/Sao_Paulo",
          weekStartsOn: 0,
        },
        services: {
          defaultDurations: { sermon: 40, song: 5 },
          usualStartTime: "10:00",
          showNotes: true,
          showServiceDuration: true,
          autoSave: true,
        },
        agenda: {
          responsibilityCategories: [
            { id: "leader", label: "Liderança de Louvor", icon: "music", color: "violet" },
            { id: "preacher", label: "Pregação", icon: "mic", color: "amber" },
            { id: "sound", label: "Som", icon: "volume", color: "sky" },
            { id: "projection", label: "Projeção", icon: "monitor", color: "emerald" },
            { id: "welcome", label: "Recepção", icon: "heart", color: "rose" },
            { id: "lighting", label: "Iluminação", icon: "light", color: "indigo" },
            { id: "media", label: "Transmissão", icon: "camera", color: "cyan" },
          ],
        },
        appearance: {
          accentColor: "#6750A4",
          showBranding: true,
        },
      },
    },
    teams: DEMO_TEAMS,
    members: DEMO_PEOPLE.map((person) => {
      const isPrimary = person.memberId === DEMO_PRIMARY_MEMBER_ID;
      return {
        id: person.memberId,
        organizationId: DEMO_ORGANIZATION_ID,
        role: isPrimary ? role : person.role,
        createdAt: demoDate,
        userId: person.userId,
        teamId: person.teamId,
        user: {
          id: person.userId,
          email: person.email,
          name: person.name,
          ...(person.image ? { image: person.image } : {}),
        },
      };
    }),
  };
}
