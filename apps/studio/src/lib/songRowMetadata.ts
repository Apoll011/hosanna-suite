/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { parseChordPro } from "@hosanna/chordpro";

export interface SongRowMetadata {
  title?: string;
  artist?: string;
  song_number: number | null;
  ccliSongNumber: string | null;
  tags: string[];
}

const CCLI_PATTERN = /^\d{1,10}$/;

export function songRowMetadataFromContent(content: string): SongRowMetadata {
  const { metadata } = parseChordPro(content);
  const ccli = metadata.ccli?.trim();

  return {
    ...(metadata.title ? { title: metadata.title } : {}),
    ...(metadata.artist ? { artist: metadata.artist } : {}),
    song_number:
      metadata.songNumber && Number(metadata.songNumber) ? Number(metadata.songNumber) : null,
    ccliSongNumber: ccli && CCLI_PATTERN.test(ccli) ? ccli : null,
    tags: metadata.tags ? [...metadata.tags] : [],
  };
}
