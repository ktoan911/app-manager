import "server-only";
import type { z } from "zod";
import { AppCallError } from "./agent-client";
import { signedIn } from "./session";

export const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
export const fail = (status: number, message: string) => json({ error: message }, status);

/** Chỉ nhận yêu cầu từ chính trang này (trình duyệt luôn gửi Origin với POST). */
export function sameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  try {
    return origin !== null && new URL(origin).host === host;
  } catch {
    return false;
  }
}

/** Một API của hub: đã đăng nhập, cùng nguồn, thân JSON đúng `schema`; lỗi của app con thành câu dễ hiểu. */
export async function handle<T extends z.ZodType>(
  request: Request,
  schema: T,
  run: (body: z.output<T>) => Promise<unknown>,
): Promise<Response> {
  if (!sameOrigin(request)) return fail(403, "Yêu cầu không hợp lệ.");
  if (!(await signedIn())) return fail(401, "Phiên đăng nhập đã hết. Hãy đăng nhập lại.");
  const parsed = schema.safeParse(await request.json().catch(() => undefined));
  if (!parsed.success) return fail(400, "Nội dung gửi lên không đúng.");
  try {
    return json(await run(parsed.data));
  } catch (error) {
    if (error instanceof AppCallError) return fail(error.status, error.message);
    console.error("[hub]", new URL(request.url).pathname, error);
    return fail(500, "App quản lý gặp lỗi. Hãy thử lại.");
  }
}
