// SPDX-License-Identifier: AGPL-3.0-only
import { Router } from "express";
import { env } from "../config/env.js";

export const envRouter = Router();

// Values go to the function log only: the route itself is public.
envRouter.get("/", (_req, res) => {
  console.log("[env] api", JSON.stringify(env, null, 2));
  res.json({ ok: true, app: "api" });
});
