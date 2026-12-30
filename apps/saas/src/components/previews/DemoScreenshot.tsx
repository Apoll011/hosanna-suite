// SPDX-License-Identifier: AGPL-3.0-only
import { cn } from "@/lib/utils";

export const demoScreenshots = {
  studio: "/screenshots/studio-desktop.png",
  studioEditor: "/screenshots/studio-chordpro-editor.png",
  planning: "/screenshots/planning-desktop.png",
  planningService: "/screenshots/planning-service-detail.png",
  libraryMobile: "/screenshots/music-library-mobile.png",
  navigationMobile: "/screenshots/music-navigation-mobile.png",
  servicesMobile: "/screenshots/music-services-mobile.png",
  chartMobile: "/screenshots/music-chart-mobile.png",
  orderMobile: "/screenshots/music-order-mobile.png",
  chordproMobile: "/screenshots/music-chordpro-mobile.png",
  songChartMobile: "/screenshots/music-song-chart-mobile.png",
  foldersMobile: "/screenshots/music-folders-mobile.png",
  folderSongsMobile: "/screenshots/music-folder-songs-mobile.png",
  favoritesMobile: "/screenshots/music-favorites-mobile.png",
  circleOfFifthsMobile: "/screenshots/music-circle-of-fifths-mobile.png",
  metronomeMobile: "/screenshots/music-metronome-mobile.png",
  accountMobile: "/screenshots/music-account-mobile.png",
  filterMobile: "/screenshots/music-filter-mobile.png",
  chartSettingsMobile: "/screenshots/music-chart-settings-mobile.png",
} as const;

export function DemoScreenshot({
  src,
  alt,
  className,
  imageClassName,
}: {
  src: string;
  alt: string;
  className?: string;
  imageClassName?: string;
}) {
  return (
    <figure
      className={cn(
        "overflow-hidden rounded-xl border border-border bg-card shadow-soft",
        className,
      )}
    >
      <img
        src={src}
        alt={alt}
        className={cn("block h-auto w-full", imageClassName)}
        loading="lazy"
      />
    </figure>
  );
}
