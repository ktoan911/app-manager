import { z } from "zod";
import { AppCallError, callApp } from "@/lib/agent-client";
import { appById } from "@/lib/env";
import { handle } from "@/lib/http";

export const maxDuration = 30;

const body = z.object({ app: z.string(), kind: z.string().max(64), input: z.record(z.string(), z.unknown()) });

export const POST = (request: Request) =>
  handle(request, body, async ({ app: appId, kind, input }) => {
    const app = appById(appId);
    if (!app) throw new AppCallError(404, "Không có app này.");
    return callApp(app, { op: "undo", kind, input }, z.object({ message: z.string() }));
  });
