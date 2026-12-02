// SPDX-License-Identifier: AGPL-3.0-only
import React, {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
  useTransition,
} from "react";
import { useNavigate, type NavigateOptions, type To } from "react-router-dom";
import { isRoutePreloaded, preloadRoute } from "../routes/routePreloader";

export interface NavigationTransitionContextType {
  navigate: (to: To | number, options?: NavigateOptions) => void;
  isPending: boolean;
}

const Ctx = createContext<NavigationTransitionContextType | null>(null);

export const NavigationTransitionProvider: React.FC<{
  children: React.ReactNode;
}> = ({ children }) => {
  const navigate = useNavigate();
  const [transitionPending, startTransition] = useTransition();
  const [isPreloading, setIsPreloading] = useState(false);
  const activeNavigation = useRef(0);

  const go = useCallback(
    (to: To | number, options?: NavigateOptions) => {
      if (typeof to === "number") {
        setIsPreloading(false);
        startTransition(() => navigate(to));
        return;
      }

      const path = typeof to === "string" ? to : (to.pathname ?? "");
      const navigationId = ++activeNavigation.current;

      if (isRoutePreloaded(path)) {
        setIsPreloading(false);
        startTransition(() => navigate(to, options));
        return;
      }

      const preload = preloadRoute(path);
      if (!preload) {
        setIsPreloading(false);
        startTransition(() => navigate(to, options));
        return;
      }

      setIsPreloading(true);
      const completeNavigation = () => {
        if (activeNavigation.current !== navigationId) return;
        startTransition(() => {
          navigate(to, options);
          setIsPreloading(false);
        });
      };
      void preload.then(completeNavigation, completeNavigation);
    },
    [navigate],
  );

  return (
    <Ctx.Provider value={{ navigate: go, isPending: transitionPending || isPreloading }}>
      {children}
    </Ctx.Provider>
  );
};

export const useNavTransition = () => {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useNavTransition must be used within NavigationTransitionProvider");
  return ctx;
};
