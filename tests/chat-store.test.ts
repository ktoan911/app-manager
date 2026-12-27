import { expect, it } from "vitest";
import { historyOf, splitPending, type Entry } from "@/components/chat-store";

const user = (text: string): Entry => ({ id: text, role: "user", text });
const reply = (text: string): Entry => ({ id: text, role: "assistant", text });

it("đóng trang khi chưa có trả lời thì câu cuối về lại ô nhập", () => {
  const done = [user("a"), reply("b")];
  expect(splitPending([...done, user("c")])).toEqual({ entries: done, pending: "c" });
  expect(splitPending(done)).toEqual({ entries: done, pending: "" });
  expect(splitPending([])).toEqual({ entries: [], pending: "" });
});

it("lịch sử gửi AI vừa giới hạn của máy chủ và kèm tình trạng thẻ", () => {
  const proposal = { id: "1", app: "so_tien", kind: "k", title: "Thêm chi ¥850", details: [], input: {} };
  const long = Array.from({ length: 60 }, (_, i) => (i % 2 ? reply("x".repeat(9_000)) : user("y")));
  const turns = historyOf([...long, { ...reply("Xem thẻ"), cards: [{ proposal, state: { step: "undone", message: "" } }] }, { ...user(""), photo: true }]);
  expect(turns).toHaveLength(20);
  expect(Math.max(...turns.map((t) => t.content.length))).toBe(6_000);
  expect(turns.at(-2)!.content).toBe("Xem thẻ\n[Thẻ: Thêm chi ¥850 (đã hoàn tác)]");
  expect(turns.at(-1)).toEqual({ role: "user", content: "(ảnh)" });
});
