// SPDX-License-Identifier: AGPL-3.0-only
import { configurePersonalSettings } from "@hosanna/auth";

if (typeof window !== "undefined") {
  configurePersonalSettings({
    updateUserMetadata: async () => {},
  });
}
