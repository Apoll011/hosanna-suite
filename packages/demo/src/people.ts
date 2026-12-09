// SPDX-License-Identifier: AGPL-3.0-only
/**
 * Canonical demo identities shared by auth fixtures and seeded records.
 *
 * IDs are stable across apps and locales so memberships, assignees, teams and
 * service/event responsibilities always resolve to the same people.
 */

import type { RoleId } from "@hosanna/auth";

export const DEMO_ORGANIZATION_ID = "demo-org-id";
export const DEMO_ORGANIZATION_SLUG = "hosanna-demo";
export const DEMO_PRIMARY_USER_ID = "demo-user-id";
export const DEMO_PRIMARY_MEMBER_ID = "demo-member-id";

export interface DemoTeam {
  id: string;
  name: string;
  description: string;
  memberIds: string[];
}

export interface DemoPerson {
  userId: string;
  memberId: string;
  name: string;
  email: string;
  image?: string;
  role: string;
  roles: RoleId[];
  teamId: string;
}

export const DEMO_TEAMS: DemoTeam[] = [
  {
    id: "demo-team-worship",
    name: "Equipe de Louvor",
    description: "Músicos, vocalistas e líderes de adoração",
    memberIds: [
      "demo-member-2",
      "demo-member-3",
      "demo-member-4",
      "demo-member-8",
      "demo-member-9",
      "demo-member-11",
      "demo-member-12",
    ],
  },
  {
    id: "demo-team-production",
    name: "Produção e Som",
    description: "Som, projeção, transmissão e iluminação",
    memberIds: ["demo-member-5", "demo-member-6", "demo-member-13"],
  },
  {
    id: "demo-team-pastoral",
    name: "Pastoral",
    description: "Pregação, acolhimento e cuidado da igreja",
    memberIds: ["demo-member-id", "demo-member-7", "demo-member-10", "demo-member-14"],
  },
];

export const DEMO_PEOPLE: DemoPerson[] = [
  {
    userId: DEMO_PRIMARY_USER_ID,
    memberId: DEMO_PRIMARY_MEMBER_ID,
    name: "Demo User",
    email: "demo@hosana.app",
    role: "owner",
    roles: ["owner", "org.member", "music.editor", "planning.administrator"],
    teamId: "demo-team-pastoral",
  },
  {
    userId: "demo-user-2",
    memberId: "demo-member-2",
    name: "Maria Santos",
    email: "worship@hosana.app",
    role: "org.member,music.editor,planning.coordinator",
    roles: ["org.member", "music.editor", "planning.coordinator"],
    teamId: "demo-team-worship",
  },
  {
    userId: "demo-user-3",
    memberId: "demo-member-3",
    name: "João Silva",
    email: "musician@hosana.app",
    role: "org.member,music.contributor",
    roles: ["org.member", "music.contributor"],
    teamId: "demo-team-worship",
  },
  {
    userId: "demo-user-4",
    memberId: "demo-member-4",
    name: "Ana Beatriz",
    email: "ana.beatriz@hosana.app",
    role: "org.member,music.contributor",
    roles: ["org.member", "music.contributor"],
    teamId: "demo-team-worship",
  },
  {
    userId: "demo-user-5",
    memberId: "demo-member-5",
    name: "Carlos Mendes",
    email: "carlos.mendes@hosana.app",
    role: "org.member,team.editor",
    roles: ["org.member", "team.editor"],
    teamId: "demo-team-production",
  },
  {
    userId: "demo-user-6",
    memberId: "demo-member-6",
    name: "Priscila Rocha",
    email: "priscila.rocha@hosana.app",
    role: "org.member,team.editor",
    roles: ["org.member", "team.editor"],
    teamId: "demo-team-production",
  },
  {
    userId: "demo-user-7",
    memberId: "demo-member-7",
    name: "Daniel Costa",
    email: "daniel.costa@hosana.app",
    role: "org.admin",
    roles: ["org.admin", "org.member", "planning.administrator"],
    teamId: "demo-team-pastoral",
  },
  {
    userId: "demo-user-8",
    memberId: "demo-member-8",
    name: "Rebeca Alves",
    email: "rebeca.alves@hosana.app",
    role: "org.member,music.contributor",
    roles: ["org.member", "music.contributor"],
    teamId: "demo-team-worship",
  },
  {
    userId: "demo-user-9",
    memberId: "demo-member-9",
    name: "Lucas Ferreira",
    email: "lucas.ferreira@hosana.app",
    role: "org.member,music.contributor",
    roles: ["org.member", "music.contributor"],
    teamId: "demo-team-worship",
  },
  {
    userId: "demo-user-10",
    memberId: "demo-member-10",
    name: "Sofia Martins",
    email: "sofia.martins@hosana.app",
    role: "org.member,planning.participant",
    roles: ["org.member", "planning.participant"],
    teamId: "demo-team-pastoral",
  },
  {
    userId: "demo-user-11",
    memberId: "demo-member-11",
    name: "Helena Duarte",
    email: "helena.duarte@hosana.app",
    role: "org.member,music.contributor",
    roles: ["org.member", "music.contributor"],
    teamId: "demo-team-worship",
  },
  {
    userId: "demo-user-12",
    memberId: "demo-member-12",
    name: "Tiago Moreira",
    email: "tiago.moreira@hosana.app",
    role: "org.member,music.contributor",
    roles: ["org.member", "music.contributor"],
    teamId: "demo-team-worship",
  },
  {
    userId: "demo-user-13",
    memberId: "demo-member-13",
    name: "Bianca Freitas",
    email: "bianca.freitas@hosana.app",
    role: "org.member,team.editor",
    roles: ["org.member", "team.editor"],
    teamId: "demo-team-production",
  },
  {
    userId: "demo-user-14",
    memberId: "demo-member-14",
    name: "Paulo Nunes",
    email: "paulo.nunes@hosana.app",
    role: "org.member,planning.participant",
    roles: ["org.member", "planning.participant"],
    teamId: "demo-team-pastoral",
  },
];

export const DEMO_PERSON_BY_MEMBER_ID: ReadonlyMap<string, DemoPerson> = new Map(
  DEMO_PEOPLE.map((person) => [person.memberId, person]),
);

export function getDemoPerson(memberId: string): DemoPerson | undefined {
  return DEMO_PERSON_BY_MEMBER_ID.get(memberId);
}
