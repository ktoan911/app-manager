import "server-only";
import { createHmac, timingSafeEqual, createHash } from "node:crypto";
import { cookies } from "next/headers";
import { authConfig } from "./env";

/** Phiên đăng nhập: cookie "hết hạn.chữ ký" ký bằng HUB_SESSION_SECRET và mật khẩu, không cần CSDL. */
export const COOKIE = "hub_session";
export const SESSION_DAYS = 60;

const sign = (value: string, config: { password: string; secret: string }) =>
  // Mật khẩu nằm trong khóa ký: đổi mật khẩu là mọi phiên cũ hết hiệu lực.
  createHmac("sha256", `${config.secret}\n${config.password}`).update(value).digest("base64url");

function same(a: string, b: string): boolean {
  const h = (s: string) => createHash("sha256").update(s).digest();
  return timingSafeEqual(h(a), h(b));
}

export function createSession(now = Date.now()): string | null {
  const config = authConfig();
  if ("error" in config) return null;
  const exp = String(now + SESSION_DAYS * 86_400_000);
  return `${exp}.${sign(exp, config)}`;
}

export function validSession(token: string | undefined, now = Date.now()): boolean {
  const config = authConfig();
  if ("error" in config || !token) return false;
  const [exp, mac, ...rest] = token.split(".");
  if (!exp || !mac || rest.length > 0 || !/^\d+$/.test(exp)) return false;
  return same(mac, sign(exp, config)) && Number(exp) > now;
}

export function checkPassword(given: string): boolean {
  const config = authConfig();
  return !("error" in config) && same(given.normalize("NFC").trim(), config.password.normalize("NFC"));
}

export async function signedIn(): Promise<boolean> {
  return validSession((await cookies()).get(COOKIE)?.value);
}
