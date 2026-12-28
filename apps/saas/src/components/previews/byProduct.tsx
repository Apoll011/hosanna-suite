// SPDX-License-Identifier: AGPL-3.0-only
import type { ProductId } from "@/data/products";

import { DemoScreenshot, demoScreenshots } from "./DemoScreenshot";
import {
  CommunityConcept,
  FinanceConcept,
  PresenterConcept,
  SuiteArchitecture,
} from "./SuitePreviews";

export function ProductPreview({ id, label }: { id: ProductId; label?: string | undefined }) {
  switch (id) {
    case "account":
      return <SuiteArchitecture />;
    case "music":
      return <DemoScreenshot src={demoScreenshots.studio} alt="Hosanna Studio demo" />;
    case "planning":
      return (
        <DemoScreenshot
          src={demoScreenshots.planningService}
          alt="Hosanna Planning service order demo"
        />
      );
    case "presenter":
      return <PresenterConcept label={label} />;
    case "community":
      return <CommunityConcept label={label} />;
    case "finance":
      return <FinanceConcept label={label} />;
  }
}
