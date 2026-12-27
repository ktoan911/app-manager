import "server-only";
import { z } from "zod";
import { apps, TZ, type ConnectedApp } from "./env";

/** Lỗi đã viết sẵn cho người dùng đọc. */
export class AppCallError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

/** Gửi đi rồi mà không nhận được trả lời: không biết app đã làm hay chưa. */
export class LostReplyError extends AppCallError {}

/** Gọi `/api/agent` của một app con (giao thức agent/v1, README). */
export async function callApp<T extends z.ZodType>(
  app: ConnectedApp,
  body: { op: string } & Record<string, unknown>,
  schema: T,
  timeoutMs = 25_000,
): Promise<z.output<T>> {
  if (!app.key) throw new AppCallError(409, `${app.name} chưa có khóa kết nối.`);
  const wrongKey = () => new AppCallError(502, `${app.name} từ chối khóa kết nối. Hãy kiểm tra ${app.envPrefix}_KEY.`);
  // Khóa có dấu hay khoảng trắng không gửi được trong header: dán nhầm chữ khác vào biến môi trường.
  if (!/^[!-~]+$/.test(app.key)) throw wrongKey();
  let res: Response;
  try {
    res = await fetch(`${app.url}/api/agent`, {
      method: "POST",
      headers: { authorization: `Bearer ${app.key}`, "content-type": "application/json" },
      body: JSON.stringify({ ...body, tz: TZ() }),
      cache: "no-store",
      // Khóa chỉ được gửi tới đúng địa chỉ đã khai báo.
      redirect: "error",
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch {
    throw new LostReplyError(502, `Không kết nối được ${app.name}. Hãy thử lại.`);
  }
  const data: unknown = await res.json().catch(() => undefined);
  if (!res.ok) {
    if (res.status === 401) throw wrongKey();
    if (res.status === 404 && data === undefined) {
      throw new AppCallError(502, `${app.name} chưa có cửa cho app quản lý. Hãy deploy bản mới của app đó.`);
    }
    const message = z.object({ error: z.object({ message: z.string() }) }).safeParse(data);
    throw new AppCallError(
      res.status >= 500 ? 502 : res.status,
      message.success ? message.data.error.message.slice(0, 500) : `${app.name} trả lỗi ${res.status}.`,
    );
  }
  const parsed = schema.safeParse(data);
  if (!parsed.success) throw new AppCallError(502, `${app.name} trả dữ liệu không đúng giao thức.`);
  return parsed.data;
}

const record = z.record(z.string(), z.unknown());
export const proposalSchema = z.object({
  kind: z.string(),
  title: z.string(),
  details: z.array(z.string()),
  input: record,
});
export const manifestSchema = z.object({
  protocol: z.literal("agent/v1"),
  instructions: z.string(),
  image: z.object({ label: z.string() }).optional(),
  tools: z.array(
    z.object({ name: z.string().regex(/^[a-z0-9_]{1,48}$/), description: z.string(), parameters: record }),
  ),
});
export type Manifest = z.output<typeof manifestSchema>;
export const callSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("data"), data: z.unknown() }),
  z.object({ type: z.literal("proposal"), proposal: proposalSchema }),
  z.object({ type: z.literal("link"), title: z.string(), href: z.string() }),
]);
export const executeSchema = z.object({
  message: z.string(),
  href: z.string().nullish(),
  undo: z.object({ kind: z.string(), input: record }).optional(),
});
export const imageSchema = z.object({ message: z.string(), proposals: z.array(proposalSchema) });
export const connectedApps = () => apps().filter((a) => a.key);
