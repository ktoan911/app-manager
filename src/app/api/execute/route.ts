import { z } from "zod";
import { AppCallError, callApp, executeSchema } from "@/lib/agent-client";
import { appById, appHref } from "@/lib/env";
import { handle } from "@/lib/http";
import type { ExecuteReply } from "@/lib/types";

export const maxDuration = 30;

const body = z.object({
  id: z.uuid(),
  app: z.string(),
  kind: z.string().max(64),
  input: z.record(z.string(), z.unknown()),
});

/** Người dùng đã bấm Xác nhận: giờ mới ghi vào app con. */
export const POST = (request: Request) =>
  handle(request, body, async ({ id, app: appId, kind, input }): Promise<ExecuteReply> => {
    const app = appById(appId);
    if (!app) throw new AppCallError(404, "Không có app này.");
    const r = await callApp(app, { op: "execute", kind, input, idempotencyKey: id }, executeSchema);
    return { message: r.message, href: r.href ? appHref(app, r.href) : null, ...(r.undo ? { undo: r.undo } : {}) };
  });
