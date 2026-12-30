// SPDX-License-Identifier: AGPL-3.0-only
import type { Dict } from "../en";

export const homeExtras: Pick<
  Dict["home"],
  "faqTitle" | "faqBody" | "supportTitle" | "supportBody" | "supportCta"
> = {
  faqTitle: "A few things teams ask before starting.",
  faqBody: "Straight answers about what's available, how the trial works and what comes next.",
  supportTitle: "Help bring Hosanna to more churches.",
  supportBody:
    "If this work matters to your church, you can support its continued development through our GoFundMe campaign.",
  supportCta: "Support Hosanna on GoFundMe",
};

export const mobileExtras: Pick<
  Dict["mobile"],
  "downloadTitle" | "downloadBody" | "androidLabel" | "downloadCta" | "installNote"
> = {
  downloadTitle: "Your songbook goes where the team goes.",
  downloadBody:
    "Open the service, make the chart yours and keep playing when the venue Wi-Fi gives up. Get Hosanna Music for Android on Google Play.",
  androidLabel: "Available on Google Play",
  downloadCta: "Get it on Google Play",
  installNote: "Available for Android phones and tablets.",
};

export const migration: Dict["migration"] = {
  title: "Bring your song library with you.",
  body: "Moving from another songbook? Studio currently imports Songbook Pro backups. Imports from other platforms are planned and clearly marked here.",
  whereFrom: "Where do your songs come from?",
  chordsAndSetlists: "Chords and setlists",
  availableLabel: "Available now",
  plannedLabel: "Planned, not available yet",
  importNote:
    "Songbook Pro import accepts .sbpbackup files and dataFile.txt. Audio files are not included.",
  cta: "Open Music to import a backup",
  sources: [
    {
      name: "Songbook Pro",
      status: "live",
      detail: "Import a .sbpbackup archive or dataFile.txt into your Music library.",
    },
    {
      name: "OnSong",
      status: "planned",
      detail: "A direct OnSong migration is planned, but is not available yet.",
    },
    {
      name: "Planning Center",
      status: "planned",
      detail: "A direct import is planned, but is not available yet.",
    },
    {
      name: "Chord1",
      status: "planned",
      detail: "A direct import is planned, but is not available yet.",
    },
  ],
};

export const aboutExtras: Pick<
  Dict["about"],
  | "visionTitle"
  | "visionBody"
  | "visionQuote"
  | "openSourceTitle"
  | "openSourceBody"
  | "openSourceLicense"
  | "openSourceAppCta"
  | "openSourceSuiteCta"
> = {
  visionTitle: "Technology should support worship, not complicate it.",
  visionBody:
    "Hosanna is here to reduce the friction between preparation and worship, giving church teams more room to serve people.",
  visionQuote:
    "May Hosanna be a blessing to your church, your worship team and everyone who serves through music.",
  openSourceTitle: "The code is public. Read it, fork it, contribute.",
  openSourceBody:
    "The Hosanna suite is published under AGPL-3.0-only. You can inspect, modify and redistribute the code under the terms of that licence. Hosanna Cloud is a separately managed service.",
  openSourceLicense: "AGPL-3.0-only",
  openSourceAppCta: "Music app source",
  openSourceSuiteCta: "Suite source",
};
