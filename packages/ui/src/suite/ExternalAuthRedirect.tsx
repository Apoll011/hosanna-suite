// SPDX-License-Identifier: AGPL-3.0-only
import { redirectToAuthApp } from "@hosanna/auth/client";
import React, { useEffect } from "react";
import { Spinner } from "../primitives/Spinner";

export const ExternalAuthRedirect: React.FC<{ path: string }> = ({ path }) => {
  useEffect(() => {
    redirectToAuthApp(path, {
      preserveSearch: true,
      returnUrl: `${window.location.origin}/`,
    });
  }, [path]);

  return (
    <div className="h-screen w-screen flex items-center justify-center bg-m3-bg">
      <Spinner size="lg" />
    </div>
  );
};
