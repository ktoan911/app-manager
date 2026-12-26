import { cookies } from "next/headers";
import { z } from "zod";
import { authConfig } from "@/lib/env";
import { fail, json, sameOrigin } from "@/lib/http";
import { checkPassword, COOKIE, createSession, SESSION_DAYS } from "@/lib/session";

const body = z.object({ password: z.string().max(200) });

/** Chặn dò mật khẩu trong một máy chủ; mật khẩu tối thiểu 12 ký tự lo phần còn lại. */
const PER_MINUTE = 10;
const tries = { minute: 0, n: 0 };

export async function POST(request: Request) {
  if (!sameOrigin(request)) return fail(403, "Yêu cầu không hợp lệ.");
  const config = authConfig();
  if ("error" in config) return fail(503, config.error);
  const minute = Math.floor(Date.now() / 60_000);
  if (tries.minute !== minute) Object.assign(tries, { minute, n: 0 });
  if (++tries.n > PER_MINUTE) return fail(429, "Thử quá nhiều lần. Hãy đợi một phút.");
  const parsed = body.safeParse(await request.json().catch(() => undefined));
  if (!parsed.success || !checkPassword(parsed.data.password)) return fail(401, "Mật khẩu không đúng.");
  (await cookies()).set(COOKIE, createSession()!, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DAYS * 86_400,
  });
  return json({ ok: true });
}
