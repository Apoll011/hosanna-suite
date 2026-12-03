/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useI18n } from "@/src/lib/i18n";
import { songImportRegistry, type ProvidersMetadata } from "@/src/lib/import";
import { useActiveRole, SettingsAboutTab, type SettingsAboutDependency } from "@hosanna/ui";
import { startInteractiveOnboarding, startProductTour } from "@/src/lib/tour";
import React, { useEffect, useState } from "react";
import { useAuth } from "../../contexts/AuthContext";

const PRODUCTION_DEPENDENCIES: SettingsAboutDependency[] = [
  { name: "Better Auth", license: "MIT", type: "Autenticação & RBAC" },
  { name: "@tailwindcss/vite", license: "MIT", type: "Estilização" },
  { name: "Lucide React", license: "ISC", type: "Ícones" },
  { name: "React Router Dom", license: "MIT", type: "Navegação" },
  {
    name: "@atlaskit/pragmatic-drag-and-drop",
    license: "Apache-2.0",
    type: "Drag & Drop",
  },
  {
    name: "@atlaskit/pragmatic-drag-and-drop-hitbox",
    license: "Apache-2.0",
    type: "Drag & Drop",
  },
  {
    name: "@hosanna/chordpro",
    license: "Apache-2.0",
    type: "Editor, Renderizador e Parser ChordPro",
  },
  { name: "ace-builds", license: "BSD-3-Clause", type: "Editor de Código" },
  { name: "autoprefixer", license: "MIT", type: "Processador CSS" },
  {
    name: "better-inbox",
    license: "MIT",
    type: "Comunicação / Notificações",
  },
  {
    name: "dotenv",
    license: "BSD-2-Clause",
    type: "Gestão de Variáveis de Ambiente",
  },
  { name: "preact", license: "MIT", type: "Framework UI" },
  { name: "qrcode.react", license: "ISC", type: "Geração de QR Code" },
  {
    name: "react-ace",
    license: "MIT",
    type: "Componente de Editor de Código",
  },
  {
    name: "react-error-boundary",
    license: "MIT",
    type: "Tratamento de Erros UI",
  },
  { name: "react-hook-form", license: "MIT", type: "Gestão de Formulários" },
  { name: "tailwindcss", license: "MIT", type: "Estilização" },
];

export const AboutTab: React.FC<{ active: boolean }> = ({ active }) => {
  const { organization } = useAuth();
  const { language } = useI18n();
  const { role } = useActiveRole();
  const [providers, setProviders] = useState<ProvidersMetadata[]>([]);

  useEffect(() => {
    let cancelled = false;
    void songImportRegistry.refresh().then(() => {
      if (cancelled) return;
      setProviders(songImportRegistry.getProviders());
    });
    return () => {
      cancelled = true;
    };
  }, [organization?.id]);

  const canRelaunchTour = role !== null;

  return (
    <SettingsAboutTab
      active={active}
      appName="Hosanna Studio"
      appVersion={APP_VERSION}
      organizationName={organization?.name}
      repoUrl="https://github.com/Apoll011/Hosana-dashboard"
      language={language}
      providers={providers}
      dependencies={PRODUCTION_DEPENDENCIES}
      onStartProductTour={canRelaunchTour ? () => startProductTour() : undefined}
      onStartInteractiveTour={canRelaunchTour ? () => startInteractiveOnboarding() : undefined}
    />
  );
};
