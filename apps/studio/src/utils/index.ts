/**
 * @license
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { getApiClient } from "@hosanna/workspace-data/api";
import { CifraResult } from "@hosanna/workspace-data/types";

export async function getCifra(url: string): Promise<CifraResult> {
  try {
    const params = new URLSearchParams({ url });

    const client = getApiClient();
    const res = await client.request<CifraResult>(`/cifra?${params.toString()}`);
    return res;
  } catch (error) {
    return {
      url,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}
