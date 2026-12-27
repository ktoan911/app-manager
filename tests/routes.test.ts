import { afterEach, beforeEach, expect, it, vi } from "vitest";

const jar = vi.hoisted(() => new Map<string, string>());
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (k: string) => (jar.has(k) ? { value: jar.get(k) } : undefined),
    set: (k: string, v: string) => void jar.set(k, v),
    delete: (k: string) => void jar.delete(k),
  }),
}));
import { POST as chat } from "@/app/api/chat/route";
import { POST as execute } from "@/app/api/execute/route";
import { POST as login } from "@/app/api/login/route";
import { POST as logout } from "@/app/api/logout/route";
import { POST as undo } from "@/app/api/undo/route";

const PASSWORD = "mật khẩu rất dài";
const post = (run: (r: Request) => Promise<Response>, body: unknown, origin = "https://hub.test") =>
  run(new Request("https://hub.test/api/x", { method: "POST", headers: { host: "hub.test", origin }, body: typeof body === "string" ? body : JSON.stringify(body) }));
const card = { id: "0c7a3f6e-0f0f-4c43-9d5b-6d1f5a1d2b11", app: "so_tien", kind: "createTransaction", input: { amount: 850 } };

let app: (init: RequestInit) => Response;
beforeEach(() => {
  jar.clear();
  Object.assign(process.env, { HUB_PASSWORD: PASSWORD, HUB_SESSION_SECRET: "s".repeat(40), SO_TIEN_URL: "https://tien.test", SO_TIEN_KEY: "k1" });
  vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => app(init));
});
afterEach(() => vi.unstubAllGlobals());

it("chưa đăng nhập, khác nguồn hoặc thân hỏng thì không gọi tới app nào", async () => {
  app = () => expect.unreachable("đã gọi app");
  for (const run of [chat, execute, undo]) expect((await post(run, card)).status).toBe(401);
  expect((await post(login, { password: "sai" })).status).toBe(401);
  expect((await post(login, { password: PASSWORD }, "https://evil.test")).status).toBe(403);
  expect((await post(login, { password: ` ${PASSWORD} ` })).status).toBe(200);
  for (const run of [chat, execute, undo]) expect((await post(run, card, "https://evil.test")).status).toBe(403);
  for (const run of [chat, execute, undo]) expect((await post(run, "{")).status).toBe(400);
  expect((await post(execute, { ...card, id: "1" })).status).toBe(400);
  expect((await post(execute, { ...card, app: "la" })).status).toBe(404);
  expect((await post(chat, { messages: [{ role: "assistant", content: "x" }] })).status).toBe(400);
  expect((await post(chat, { messages: [{ role: "user", content: " " }] })).status).toBe(400);
  expect((await post(chat, { messages: [{ role: "user", content: "x" }], image: "data:text/html;base64,AA==" })).status).toBe(400);
  await post(logout, {});
  expect((await post(execute, card)).status).toBe(401);
});

it("xác nhận gửi mã thẻ làm khóa chống ghi trùng; link chỉ nằm trong app đó", async () => {
  await post(login, { password: PASSWORD });
  let sent: unknown;
  app = (init) => {
    sent = JSON.parse(String(init.body));
    return Response.json({ message: "Đã ghi", href: "//evil.test/x", undo: { kind: "u", input: {} } });
  };
  const body = await (await post(execute, card)).json();
  expect(sent).toMatchObject({ op: "execute", kind: card.kind, input: card.input, idempotencyKey: card.id });
  expect(body).toMatchObject({ message: "Đã ghi", undo: { kind: "u" } });
  expect(new URL(body.href).origin).toBe("https://tien.test");
});

it("app hỏng khi đang ghi: nói đúng tình trạng", async () => {
  await post(login, { password: PASSWORD });
  const run = async () => {
    const r = await post(execute, card);
    return [r.status, ((await r.json()) as { error: string }).error] as const;
  };
  app = () => {
    throw new TypeError("mất mạng");
  };
  expect(await run()).toEqual([504, expect.stringContaining("sẽ không bị ghi hai lần")]);
  app = () => Response.json({ error: { code: "UNAUTHORIZED", message: "x" } }, { status: 401 });
  // Không được là 401: trình duyệt sẽ tưởng phiên của app quản lý đã hết.
  expect(await run()).toEqual([502, expect.stringContaining("SO_TIEN_KEY")]);
  process.env.SO_TIEN_KEY = "khóa dán nhầm";
  expect(await run()).toEqual([502, expect.stringContaining("SO_TIEN_KEY")]);
  process.env.SO_TIEN_KEY = "k1";
  app = () => Response.json({ error: { code: "CONFLICT", message: "Kỳ đã chốt" } }, { status: 409 });
  expect(await run()).toEqual([409, "Kỳ đã chốt"]);
  app = () => new Response("<html>", { status: 200 });
  expect((await run())[0]).toBe(502);
});
