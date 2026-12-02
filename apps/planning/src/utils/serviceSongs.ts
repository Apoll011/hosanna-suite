/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { getDatabase } from "@hosanna/workspace-data/db";
import type { Service, Song } from "@hosanna/workspace-data/types";

export async function getServiceSongs(service: Service): Promise<Song[]> {
  const songIds = [
    ...new Set(
      (service.elements ?? [])
        .filter((element) => element.type === "song")
        .map((element) => element.songId)
        .filter((id): id is string => Boolean(id)),
    ),
  ];
  if (songIds.length === 0) return [];

  const db = await getDatabase();
  const docs = await Promise.all(songIds.map((id) => db.songs.findOne(id).exec()));
  return docs.filter((doc) => doc !== null).map((doc) => doc.toJSON() as Song);
}
