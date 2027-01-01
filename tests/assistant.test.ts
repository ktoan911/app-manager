import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { plainText, readImage, runAssistant } from "@/lib/assistant";

/* eslint-disable @typescript-eslint/no-explicit-any -- giả lập thân yêu cầu */
type Reply = { content?: string; calls?: [string, unknown][]; thinking?: string; raw?: string; status?: number };
let script: Reply[] = [];
let asked: any[] = [];
let sent: { url: string; auth: string; body: any }[] = [];
let down = "";

const manifest = (instructions: string, tools: string[], image = false) => ({
  protocol: "agent/v1",
  instructions,
  tools: tools.map((name) => ({ name, description: name, parameters: { type: "object", properties: { amount: { type: "integer" } } } })),
  ...(image ? { image: { label: "Hóa đơn" } } : {}),
});

beforeEach(() => {
  Object.assign(process.env, { DEEPINFRA_API_KEY: "di", SO_TIEN_URL: "https://tien.test", SO_TIEN_KEY: "k1", KOTOBA_URL: "https://tu.test", KOTOBA_KEY: "k2" });
  script = [];
  asked = [];
  sent = [];
  down = "";
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body));
    if (url.includes("deepinfra")) {
      asked.push(body);
      const r = script.shift() ?? { content: "Bạn xem thẻ nhé." };
      if (r.status) return new Response("{}", { status: r.status });
      if (r.raw) return new Response(r.raw);
      return Response.json({
        choices: [{ message: { content: r.content ?? null, reasoning_content: r.thinking, tool_calls: r.calls?.map(([name, args], i) => ({ id: `c${i}`, function: { name, arguments: JSON.stringify(args) } })) } }],
      });
    }
    sent.push({ url, auth: (init.headers as any).authorization, body });
    if (down && url.startsWith(down)) throw new TypeError("down");
    const money = url.startsWith("https://tien.test");
    if (body.op === "manifest") return Response.json(money ? manifest("Tài khoản: a1", ["propose_transaction", "get_budget"], true) : manifest("Tập: N3", ["add_words"]));
    if (body.op === "image") return Response.json({ message: "Đọc xong", proposals: [{ kind: "createTransaction", title: "Hóa đơn", details: [], input: {} }] });
    if (body.tool === "get_budget") return Response.json({ type: "data", data: { remaining: 12_000 } });
    if (body.args.amount === -1) return Response.json({ error: { code: "VALIDATION", message: "Số tiền phải dương" } }, { status: 400 });
    return Response.json({ type: "proposal", proposal: { kind: body.tool, title: `Đề xuất ${body.tool}`, details: [], input: body.args } });
  });
});
afterEach(() => vi.unstubAllGlobals());

const say = (content: string) => runAssistant([{ role: "user", content }]);

describe("agent chọn app", () => {
  it("gọi đúng app với đúng khóa, chỉ tạo thẻ, không tự ghi", async () => {
    script = [{ calls: [["so_tien__propose_transaction", { amount: 850 }], ["kotoba__add_words", { deck: "N3" }]] }];
    const r = await say("ghi 850 yên và thêm từ 猫");
    expect(r.proposals.map((p) => [p.app, p.title])).toEqual([
      ["so_tien", "Đề xuất propose_transaction"],
      ["kotoba", "Đề xuất add_words"],
    ]);
    const calls = sent.filter((s) => s.body.op === "call");
    expect(calls.map((c) => [c.url, c.auth, c.body.tool])).toEqual([
      ["https://tien.test/api/agent", "Bearer k1", "propose_transaction"],
      ["https://tu.test/api/agent", "Bearer k2", "add_words"],
    ]);
    expect(sent.some((s) => s.body.op === "execute")).toBe(false);
    expect(r.message).toBe("Bạn xem thẻ nhé.");
  });

  it("gửi lại phần suy nghĩ của lượt gọi công cụ (DeepSeek bắt buộc), không hiện cho người dùng", async () => {
    script = [{ thinking: "cần đọc ngân sách", calls: [["so_tien__get_budget", {}]] }, { thinking: "xong", content: "Còn 12.000 yên." }];
    expect((await say("ngân sách?")).message).toBe("Còn 12.000 yên.");
    expect(asked[1].messages.at(-2)).toMatchObject({ role: "assistant", reasoning_content: "cần đọc ngân sách" });
  });

  it("đưa số liệu và lỗi của app lại cho AI", async () => {
    script = [
      { calls: [["so_tien__get_budget", {}], ["so_tien__propose_transaction", { amount: -1 }], ["la__x", {}]] },
      { content: "<think>nghĩ</think>Còn 12.000 yên." },
    ];
    const r = await say("ngân sách?");
    expect(r).toMatchObject({ message: "Còn 12.000 yên.", proposals: [] });
    const results = asked[1].messages.filter((m: any) => m.role === "tool").map((m: any) => m.content);
    expect(results[0]).toContain("12000");
    expect(results[1]).toContain("Số tiền phải dương");
    expect(results[2]).toContain("Không có công cụ");
  });

  it("một app hỏng thì vẫn làm việc với app kia và nói cho AI biết", async () => {
    down = "https://tu.test";
    script = [{ content: "ok" }];
    await say("chào");
    expect(asked[0].messages[0].content).toContain("Không kết nối được Kotoba");
    expect(asked[0].tools.every((t: any) => /^(so_tien|hub)__/.test(t.function.name))).toBe(true);
  });

  it("app không có cổng cho agent thì chỉ mở được", async () => {
    script = [{ calls: [["hub__open_app", { app: "tabicho" }]] }];
    const r = await say("mở sổ du lịch");
    expect(r.links).toEqual([{ app: "tabicho", title: "Tabichō", href: "https://tabicho-mu.vercel.app" }]);
    expect(asked[0].messages[0].content).toMatch(/chỉ mở được[^#]*Tabichō \(tabicho\)/);
    expect(sent.some((s) => s.url.includes("tabicho"))).toBe(false);
  });

  it("AI gọi công cụ mãi thì vòng cuối buộc phải trả lời", async () => {
    script = [...Array.from({ length: 6 }, () => ({ calls: [["so_tien__get_budget", {}]] as [string, unknown][] })), { content: "Xong" }];
    expect((await say("?")).message).toBe("Xong");
    expect(asked.at(-1).tools).toBeUndefined();
  });

  it("một câu hai việc: có thẻ rồi vẫn làm nốt phần hỏi", async () => {
    script = [{ calls: [["so_tien__propose_transaction", { amount: 850 }]] }, { calls: [["so_tien__get_budget", {}]] }, { content: "Còn 12.000 yên. Bạn xem thẻ để ghi nhé." }];
    const r = await say("ghi 850 yên, rồi cho biết ngân sách còn bao nhiêu");
    expect(r.proposals).toHaveLength(1);
    expect(r.message).toContain("12.000");
  });

  it("AI gọi lặp cùng một việc thì chỉ ra một thẻ; hai khoản khác nhau thì hai thẻ", async () => {
    const same: [string, unknown] = ["so_tien__propose_transaction", { amount: 850 }];
    script = [{ calls: [same, same] }, { calls: [same, ["so_tien__propose_transaction", { amount: 900 }]] }];
    expect((await say("ghi")).proposals.map((p) => p.input.amount)).toEqual([850, 900]);
  });

  it("nhận tên công cụ thiếu phần app và số viết thành chữ", async () => {
    script = [{ calls: [["propose_transaction", { amount: "850" }]] }];
    const r = await say("ghi");
    expect(r.proposals[0]).toMatchObject({ app: "so_tien", input: { amount: 850 } });
  });

  it("dịch vụ AI lỗi thoáng qua thì thử lại; hỏng sau khi có thẻ thì vẫn giữ thẻ", async () => {
    script = [{ status: 503 }, { content: "Chào bạn" }];
    expect((await say("chào")).message).toBe("Chào bạn");
    script = [{ calls: [["so_tien__propose_transaction", { amount: 850 }]] }, { status: 500 }, { status: 500 }];
    const r = await say("ghi");
    expect(r).toMatchObject({ message: "Bạn xem lại rồi bấm Xác nhận để ghi.", proposals: [{ app: "so_tien" }] });
  });

  it.each([
    [{ status: 401 }, 503, /Khóa DeepInfra/],
    [{ status: 400 }, 502, /AI đang lỗi/],
    [{ raw: "<html>" }, 502, /không đọc được/],
    [{ raw: '{"choices":[]}' }, 502, /không đọc được/],
  ])("AI trả hỏng %j thì báo lỗi dễ hiểu", async (reply, status, message) => {
    script = [reply as Reply];
    await expect(say("chào")).rejects.toMatchObject({ status, message: expect.stringMatching(message) });
  });

  it("AI không nói gì thì vẫn có câu trả lời; bỏ dấu Markdown và phần suy nghĩ", async () => {
    script = [{ content: "" }];
    expect((await say("?")).message).toMatch(/chưa có câu trả lời/);
    expect(plainText("<think>a\nb</think>## Tổng\n**Ăn uống**: 5 * 3\n* một\n* hai")).toBe("Tổng\nĂn uống: 5 * 3\n- một\n- hai");
    expect(plainText("<think>dở dang")).toBe("");
    expect(plainText("Bạn xem nhé.\n[Thẻ: Thêm chi ¥850 (đã ghi)]")).toBe("Bạn xem nhé.");
  });

  it("không app nào dùng được thì nói rõ lý do", async () => {
    down = "https://";
    await expect(say("chào")).rejects.toMatchObject({ status: 502, message: expect.stringContaining("Không kết nối được Sổ Tiền") });
  });

  it("ảnh đi thẳng tới app nhận ảnh", async () => {
    const r = await readImage("data:image/jpeg;base64,AA==", "");
    expect(r.proposals[0]).toMatchObject({ app: "so_tien", title: "Hóa đơn" });
    expect(asked).toHaveLength(0);
  });
});
