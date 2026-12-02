// SPDX-License-Identifier: AGPL-3.0-only
import { LoadingBar } from "@hosanna/ui";
import { useNavTransition } from "../contexts/NavigationTransitionContext";

export const NavigationProgressBar: React.FC = () => {
  const { isPending } = useNavTransition();

  return <LoadingBar active={isPending} />;
};
