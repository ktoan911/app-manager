import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
import { checkPassword, createSession, SESSION_DAYS, validSession } from "@/lib/session";
import { appHref } from "@/lib/env";
import { sameOrigin } from "@/lib/http";

beforeEach(() => {
  process.env.HUB_PASSWORD = "mật khẩu rất dài";
  process.env.HUB_SESSION_SECRET = "s".repeat(40);
});

describe("phiên đăng nhập", () => {
  it("nhận phiên còn hạn; từ chối phiên hết hạn, bị sửa, hoặc ký bằng mật khẩu cũ", () => {
    const now = 1_000_000;
    const token = createSession(now)!;
    expect(validSession(token, now)).toBe(true);
    expect(validSession(token, now + SESSION_DAYS * 86_400_000)).toBe(false);
    const [exp, mac] = token.split(".");
    expect(validSession(`${Number(exp) + 1}.${mac}`, now)).toBe(false);
    expect(validSession(undefined, now)).toBe(false);
    process.env.HUB_PASSWORD = "mật khẩu mới dài";
    expect(validSession(token, now)).toBe(false);
  });

  it("thiếu cấu hình hoặc mật khẩu ngắn thì không ai vào được", () => {
    expect(checkPassword("mật khẩu rất dài")).toBe(true);
    expect(checkPassword("sai")).toBe(false);
    process.env.HUB_PASSWORD = "ngắn";
    expect(checkPassword("ngắn")).toBe(false);
    expect(createSession()).toBeNull();
  });
});

it("link app con không dẫn ra ngoài app đó", () => {
  const app = { url: "https://a.example" };
  expect(appHref(app, "/#/notes/1")).toBe("https://a.example/#/notes/1");
  expect(appHref(app, "//evil.example/x")).toMatch(/^https:\/\/a\.example/);
  expect(appHref(app, "@evil.example")).toBe("https://a.example");
  expect(appHref(app, "javascript:alert(1)")).toBe("https://a.example");
});

it("chỉ nhận POST từ chính trang này", () => {
  const req = (origin?: string) => new Request("https://hub.example/api/chat", { headers: { host: "hub.example", ...(origin ? { origin } : {}) } });
  expect(sameOrigin(req("https://hub.example"))).toBe(true);
  expect(sameOrigin(req("https://evil.example"))).toBe(false);
  expect(sameOrigin(req())).toBe(false);
});
