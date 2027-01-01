import "server-only";
import { APPS, type AppEntry } from "./apps";
import type { AppView } from "./types";

const read = (name: string) => process.env[name]?.trim() || undefined;

export const TZ = () => read("HUB_TZ") ?? "Asia/Tokyo";
export const ai = () => ({
  key: read("DEEPINFRA_API_KEY"),
  model: read("DEEPINFRA_MODEL") ?? "deepseek-ai/DeepSeek-V4.1-Flash-1214",
});

export const MIN_PASSWORD = 12;
/** Mật khẩu và khóa ký phiên; thiếu hoặc quá ngắn thì không ai đăng nhập được. */
export function authConfig(): { password: string; secret: string } | { error: string } {
  const password = read("HUB_PASSWORD");
  const secret = read("HUB_SESSION_SECRET");
  if (!password || [...password].length < MIN_PASSWORD) {
    return { error: `Hãy đặt HUB_PASSWORD (ít nhất ${MIN_PASSWORD} ký tự) trên Vercel rồi deploy lại.` };
  }
  if (!secret || secret.length < 32) {
    return { error: "Hãy đặt HUB_SESSION_SECRET (ít nhất 32 ký tự) trên Vercel rồi deploy lại." };
  }
  return { password, secret };
}

export interface ConnectedApp extends AppEntry {
  key: string | undefined;
}
export const apps = (): ConnectedApp[] =>
  APPS.map((a) => ({
    ...a,
    url: ((a.envPrefix && read(`${a.envPrefix}_URL`)) || a.url).replace(/\/+$/, ""),
    key: a.envPrefix && read(`${a.envPrefix}_KEY`),
  }));
export const appById = (id: string) => apps().find((a) => a.id === id);

/** Phần của mỗi app mà trình duyệt được biết: không bao giờ có khóa. */
export const appViews = (): AppView[] =>
  apps().map(({ id, name, url, icon, about, color, examples, envPrefix, key }) => ({
    id,
    name,
    url,
    icon,
    about,
    color,
    examples,
    needsKey: !!envPrefix && !key,
  }));

/** Địa chỉ trong app con từ đường dẫn app trả về; đường dẫn lạ thì về trang đầu của app. */
export function appHref(app: { url: string }, path: unknown): string {
  if (typeof path !== "string" || !path.startsWith("/")) return app.url;
  const url = new URL(app.url + path);
  return url.origin === new URL(app.url).origin ? url.href : app.url;
}
