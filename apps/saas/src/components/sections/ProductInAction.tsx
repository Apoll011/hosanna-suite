// SPDX-License-Identifier: AGPL-3.0-only
import { DemoScreenshot, demoScreenshots } from "@/components/previews/DemoScreenshot";
import { SuiteArchitecture } from "@/components/previews/SuitePreviews";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useT } from "@/i18n";

import { Container, Heading } from "./Section";

const tabs = ["library", "editor", "calendar", "planner", "mobile", "suite"] as const;

export function MobileShowcase() {
  const t = useT();
  return (
    <div className="grid items-center gap-8 rounded-xl bg-[var(--app-music-tint)] p-6 sm:p-10 md:grid-cols-[auto_minmax(0,1fr)]">
      <DemoScreenshot
        src={demoScreenshots.chartMobile}
        alt={`Hosanna Studio: ${t.mobile.title}`}
        className="mx-auto w-52"
      />
      <div>
        <p className="font-display text-2xl text-foreground sm:text-3xl">{t.mobile.title}</p>
        <p className="mt-3 text-muted-foreground">{t.mobile.body}</p>
        <ul className="mt-5 flex flex-wrap gap-2">
          {t.mobile.features.map((f) => (
            <li
              key={f}
              className="rounded-full bg-card px-3 py-1 text-xs font-medium text-foreground ring-1 ring-border"
            >
              {f}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export function ProductInAction() {
  const t = useT();
  return (
    <section className="py-20 lg:py-28">
      <Container>
        <Heading
          eyebrow={t.home.actionEyebrow}
          title={t.home.actionTitle}
          body={t.home.actionBody}
          className="reveal"
        />
        <Tabs defaultValue="library" className="mt-10">
          <TabsList className="flex h-auto w-full justify-start gap-1 overflow-x-auto bg-secondary p-1">
            {tabs.map((k) => (
              <TabsTrigger key={k} value={k} className="min-h-10 shrink-0 px-4">
                {t.home.actionTabs[k]}
              </TabsTrigger>
            ))}
          </TabsList>
          <div className="mt-6">
            <TabsContent value="library">
              <DemoScreenshot src={demoScreenshots.studio} alt="Hosanna Studio demo" />
            </TabsContent>
            <TabsContent value="editor">
              <DemoScreenshot
                src={demoScreenshots.studioEditor}
                alt="Hosanna Studio ChordPro editor with live chart preview"
              />
            </TabsContent>
            <TabsContent value="calendar">
              <DemoScreenshot src={demoScreenshots.planning} alt="Hosanna Planning demo" />
            </TabsContent>
            <TabsContent value="planner">
              <DemoScreenshot
                src={demoScreenshots.planningService}
                alt="Hosanna Planning service order with song library"
              />
            </TabsContent>
            <TabsContent value="mobile">
              <MobileShowcase />
            </TabsContent>
            <TabsContent value="suite">
              <SuiteArchitecture />
            </TabsContent>
          </div>
        </Tabs>
      </Container>
    </section>
  );
}
