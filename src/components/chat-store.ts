"use client";

import type { FormLink, Proposal, Undo } from "@/lib/types";

/** Trạng thái của một thẻ đề xuất sau khi người dùng bấm. */
export type CardState =
  | { step: "open"; error?: string }
  | { step: "saving" }
  | { step: "done"; message: string; href: string | null; undo?: Undo }
  | { step: "undone"; message: string }
  | { step: "dismissed" };

export interface Entry {
  id: string;
  role: "user" | "assistant";
  text: string;
  photo?: boolean;
  cards?: { proposal: Proposal; state: CardState }[];
  links?: FormLink[];
}

const KEY = "hub.chat";
const KEEP = 60;

/** Đóng trang khi chưa có trả lời: câu cuối trả về ô nhập để gửi lại. */
export function splitPending(entries: Entry[]): { entries: Entry[]; pending: string } {
  const last = entries.at(-1);
  return last?.role === "user" ? { entries: entries.slice(0, -1), pending: last.text } : { entries, pending: "" };
}

/** Cuộc trò chuyện chỉ lưu trên máy này. Thẻ đang ghi dở khi đóng trang thì mở lại: khóa chống ghi trùng lo phần còn lại. */
export function loadChat(): Entry[] {
  try {
    const entries = JSON.parse(localStorage.getItem(KEY) ?? "[]") as Entry[];
    return entries.map((e) => ({
      ...e,
      cards: e.cards?.map((c) => (c.state.step === "saving" ? { ...c, state: { step: "open" } } : c)),
    }));
  } catch {
    return [];
  }
}
export function saveChat(entries: Entry[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(entries.slice(-KEEP)));
  } catch {
    // Hết chỗ hoặc chế độ riêng tư: vẫn dùng được, chỉ không nhớ sau khi đóng.
  }
}
export function clearChat(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Không có gì để xóa.
  }
}

/** Lịch sử gửi cho AI: kèm việc đã xảy ra với từng thẻ để câu "sửa lại khoản vừa rồi" hiểu đúng. */
export function historyOf(entries: Entry[]): { role: "user" | "assistant"; content: string }[] {
  const turns = entries.map((e) => {
    const cards = (e.cards ?? []).map(({ proposal, state }) => {
      const what = { open: "chưa xác nhận", saving: "chưa xác nhận", done: "đã ghi", undone: "đã hoàn tác", dismissed: "người dùng bỏ qua" }[state.step];
      return `[Thẻ: ${proposal.title} (${what})]`;
    });
    return { role: e.role, content: [e.text || "(ảnh)", ...cards].join("\n").slice(0, 6_000) };
  });
  return turns.slice(-20);
}
