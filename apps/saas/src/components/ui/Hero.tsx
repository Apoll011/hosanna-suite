// SPDX-License-Identifier: AGPL-3.0-only
import { useNavigate } from "@tanstack/react-router";
import { useI18n } from "@/lib/i18n";
import { useCallback, useState } from "react";
import HeroCtas from "./HeroCtas";
import HeroFooter from "./HeroFooter";
import HeroHeader, { type NavItem } from "./HeroHeader";
import SplashScreen from "./SplashScreen";
import WebGLCanvas from "./WebGLCanvas";
import { useHeroSetup } from "./useHeroSetup";

const dashboardUrl = `${import.meta.env.VITE_DASHBOARD_URL}/new`;

export default function Hero({ setup }: { setup?: ReturnType<typeof useHeroSetup> }) {
  const { language, setLanguage } = useI18n();
  const [activeNav, setActiveNav] = useState<NavItem>("features");
  const internalSetup = useHeroSetup();
  const {
    headlineLines,
    contentReady,
    heroReady,
    onCanvasReady,
    onSplashReveal,
    impulseTriggerRef,
  } = setup ?? internalSetup;

  const navigate = useNavigate();

  const handleSelectNav = useCallback(
    (item: NavItem) => {
      setActiveNav(item);
      if (item === "chordpro" || item === "about" || item === "contact") {
        navigate({ to: `/${item}`, viewTransition: true });
        return;
      }
      const targetId = item === "price" ? "pricing" : "features";
      document.getElementById(targetId)?.scrollIntoView({
        behavior: "smooth",
      });
      window.history.pushState(null, "", `/#${targetId}`);
      impulseTriggerRef.current?.();
    },
    [impulseTriggerRef, navigate],
  );

  const handleLogoClick = useCallback(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
    impulseTriggerRef.current?.({ x: 0.5, y: 0.465 });
  }, [impulseTriggerRef]);

  const handleStartClick = useCallback(() => {
    window.location.assign(dashboardUrl);
  }, []);

  const handleDemoClick = useCallback(() => {
    document.getElementById("how")?.scrollIntoView({ behavior: "smooth" });
    impulseTriggerRef.current?.({ x: 0.5, y: 0.52 });
  }, [impulseTriggerRef]);

  const handleScrollClick = useCallback(() => {
    document.getElementById("features")?.scrollIntoView({ behavior: "smooth" });
    impulseTriggerRef.current?.({ x: 0.52, y: 0.48 });
  }, [impulseTriggerRef]);

  return (
    <section
      id="top"
      data-bg-theme="blue"
      className="relative h-screen min-h-140 w-full overflow-hidden bg-transparent text-white font-sans"
    >
      <SplashScreen ready={contentReady} onReveal={onSplashReveal} />
      <h1 className="sr-only">{headlineLines.join(" ")}</h1>
      {!setup && (
        <WebGLCanvas
          headlineLines={headlineLines}
          ready={heroReady}
          onFontsReady={onCanvasReady}
          impulseTriggerRef={impulseTriggerRef}
        />
      )}
      <HeroCtas
        ready={heroReady}
        language={language}
        onStartClick={handleStartClick}
        onDemoClick={handleDemoClick}
      />
      <HeroHeader
        activeNav={activeNav}
        onSelectNav={handleSelectNav}
        onLogoClick={handleLogoClick}
        language={language}
        onChangeLanguage={setLanguage}
        onTryClick={handleStartClick}
      />
      <div className="pointer-events-none relative z-10 flex h-full w-full flex-col justify-end px-4 pb-4 md:px-6 md:pb-5.5 lg:px-9 lg:pb-7">
        <HeroFooter ready={heroReady} language={language} onScrollClick={handleScrollClick} />
      </div>
    </section>
  );
}

export { Hero as FancyHero };
