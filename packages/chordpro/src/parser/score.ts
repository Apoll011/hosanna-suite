// SPDX-License-Identifier: AGPL-3.0-only
import { isValidCcli } from "./linter";
import { SongAST } from "./parser";

export interface SongScore {
  score: number;
  missing: Array<
    | "errors"
    | "sections"
    | "chords"
    | "title"
    | "artist"
    | "key"
    | "tempo"
    | "songNumber"
    | "ccli"
    | "youtube"
    | "duration"
  >;
}

export const SCORE_CRITERION_POINTS = {
  errors: 10,
  sections: 10,
  chords: 10,
  title: 15,
  artist: 15,
  key: 5,
  tempo: 5,
  songNumber: 10,
  ccli: 5,
  youtube: 10,
  duration: 5,
} as const satisfies Record<SongScore["missing"][number], number>;

export function scoreSong(song: SongAST): SongScore {
  const missing: SongScore["missing"] = [];
  let score = 0;
  const analysis = song.analyze();
  const metadata = song.metadata;
  const hasValue = (value: string | number | undefined): boolean =>
    value !== undefined && String(value).trim().length > 0;

  const addCriterion = (
    criterion: SongScore["missing"][number],
    condition: boolean,
    points: number,
  ): void => {
    if (condition) {
      score += points;
    } else {
      missing.push(criterion);
    }
  };

  addCriterion("errors", (song.errors?.length ?? 0) === 0, SCORE_CRITERION_POINTS.errors);
  addCriterion(
    "sections",
    song.sections.some((section) => section.type === "verse"),
    SCORE_CRITERION_POINTS.sections,
  );
  addCriterion("chords", analysis.uniqueChords.length > 0, SCORE_CRITERION_POINTS.chords);
  addCriterion(
    "title",
    hasValue(metadata.title) && metadata.title !== "Sem Título",
    SCORE_CRITERION_POINTS.title,
  );
  addCriterion("artist", hasValue(metadata.artist), SCORE_CRITERION_POINTS.artist);
  addCriterion(
    "key",
    hasValue(metadata.key) || hasValue(analysis.detectedKey),
    SCORE_CRITERION_POINTS.key,
  );
  addCriterion("tempo", analysis.tempo !== undefined, SCORE_CRITERION_POINTS.tempo);
  addCriterion("songNumber", hasValue(metadata.songNumber), SCORE_CRITERION_POINTS.songNumber);
  addCriterion("ccli", isValidCcli(metadata.ccli ?? ""), SCORE_CRITERION_POINTS.ccli);
  addCriterion("youtube", hasValue(metadata.youtube), SCORE_CRITERION_POINTS.youtube);
  addCriterion("duration", hasValue(metadata.duration), SCORE_CRITERION_POINTS.duration);

  return { score, missing };
}
