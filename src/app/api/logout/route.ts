import { cookies } from "next/headers";
import { fail, json, sameOrigin } from "@/lib/http";
import { COOKIE } from "@/lib/session";

export async function POST(request: Request) {
  if (!sameOrigin(request)) return fail(403, "Yêu cầu không hợp lệ.");
  (await cookies()).delete(COOKIE);
  return json({ ok: true });
}
