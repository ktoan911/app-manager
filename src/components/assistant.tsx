"use client";

import { useEffect, useRef, useState } from "react";
import type { AppView, ChatReply, ExecuteReply } from "@/lib/types";
import { api } from "./api";
import { clearChat, historyOf, loadChat, saveChat, type CardState, type Entry } from "./chat-store";
import { Launcher } from "./launcher";
import { shrinkPhoto } from "./photo";

const EXAMPLES = [
  "Ghi 850 yên ăn trưa hôm nay",
  "Thêm từ 締め切り vào Kotoba",
  "Ngân sách tháng này còn bao nhiêu?",
];

export function Assistant({ apps, draft }: { apps: AppView[]; draft: string }) {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [text, setText] = useState(draft);
  const [photo, setPhoto] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string>();
  const loaded = useRef(false);
  const end = useRef<HTMLDivElement>(null);
  const picker = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setEntries(loadChat());
    loaded.current = true;
  }, []);
  useEffect(() => {
    if (!loaded.current || entries.length === 0) return;
    saveChat(entries);
  }, [entries]);
  useEffect(() => {
    if (entries.length > 0) end.current?.scrollIntoView({ block: "end" });
  }, [entries.length, busy]);

  const send = async (raw: string) => {
    const content = raw.trim();
    if (busy || (!content && !photo)) return;
    const mine: Entry = { id: crypto.randomUUID(), role: "user", text: content, ...(photo ? { photo: true } : {}) };
    const next = [...entries, mine];
    const image = photo;
    setEntries(next);
    setText("");
    setPhoto(undefined);
    setNotice(undefined);
    setBusy(true);
    try {
      const r = await api<ChatReply>("/api/chat", { messages: historyOf(next), ...(image ? { image } : {}) });
      setEntries((all) => [
        ...all,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          text: r.message,
          cards: r.proposals.map((proposal) => ({ proposal, state: { step: "open" } })),
          links: r.links,
        },
      ]);
    } catch (error) {
      // Trả lại câu vừa gõ để gửi lại, không để một lượt hỏng trong lịch sử.
      setEntries((all) => all.filter((e) => e.id !== mine.id));
      setText(content);
      setPhoto(image);
      setNotice((error as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const setCard = (entryId: string, cardId: string, state: CardState) =>
    setEntries((all) =>
      all.map((e) =>
        e.id === entryId ? { ...e, cards: e.cards?.map((c) => (c.proposal.id === cardId ? { ...c, state } : c)) } : e,
      ),
    );

  const nameOf = (id: string) => apps.find((a) => a.id === id)?.name ?? id;

  return (
    <main className="assistant">
      <Launcher apps={apps} />

      {entries.length === 0 && !busy ? (
        <section className="empty">
          <h1>Nhắn một câu, mình làm trên đúng app</h1>
          <ul>
            {EXAMPLES.map((e) => (
              <li key={e}>
                <button onClick={() => setText(e)}>{e}</button>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <div className="thread">
          <button
            className="quiet new-chat"
            disabled={busy}
            onClick={() => {
              clearChat();
              setEntries([]);
            }}
          >
            Cuộc trò chuyện mới
          </button>
          {entries.map((e) => (
            <article key={e.id} className={e.role} aria-label={e.role === "user" ? "Bạn" : "Trợ lý"}>
              {(e.text || e.photo) && (
                <p>
                  {e.photo && <em>[Ảnh] </em>}
                  {e.text}
                </p>
              )}
              {e.cards?.map(({ proposal, state }) => (
                <Card
                  key={proposal.id}
                  app={nameOf(proposal.app)}
                  title={proposal.title}
                  details={proposal.details}
                  state={state}
                  onConfirm={async () => {
                    setCard(e.id, proposal.id, { step: "saving" });
                    try {
                      const { id, app, kind, input } = proposal;
                      const r = await api<ExecuteReply>("/api/execute", { id, app, kind, input });
                      setCard(e.id, id, { step: "done", ...r });
                    } catch (error) {
                      setCard(e.id, proposal.id, { step: "open", error: (error as Error).message });
                    }
                  }}
                  onDismiss={() => setCard(e.id, proposal.id, { step: "dismissed" })}
                  onUndo={async () => {
                    if (state.step !== "done" || !state.undo) return;
                    const r = await api<{ message: string }>("/api/undo", { app: proposal.app, ...state.undo });
                    setCard(e.id, proposal.id, { step: "undone", message: r.message });
                  }}
                />
              ))}
              {e.links?.map((l) => (
                <a key={l.href} className="form-link" href={l.href} target="_blank" rel="noreferrer">
                  {l.title} · mở {nameOf(l.app)}
                </a>
              ))}
            </article>
          ))}
          {busy && (
            <p className="thinking" role="status">
              Đang làm…
            </p>
          )}
          <div ref={end} className="end" />
        </div>
      )}

      <form
        className="composer"
        onSubmit={(e) => {
          e.preventDefault();
          void send(text);
        }}
      >
        {notice && (
          <p className="error" role="alert">
            {notice}
          </p>
        )}
        {photo && (
          <div className="photo">
            {/* eslint-disable-next-line @next/next/no-img-element -- ảnh vừa chọn, nằm trong trình duyệt */}
            <img src={photo} alt="Ảnh hóa đơn sẽ gửi" />
            <button type="button" className="quiet" onClick={() => setPhoto(undefined)}>
              Bỏ ảnh
            </button>
          </div>
        )}
        <div className="row">
          <input
            ref={picker}
            type="file"
            accept="image/*"
            hidden
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;
              try {
                setPhoto(await shrinkPhoto(file));
                setNotice(undefined);
              } catch (error) {
                setNotice((error as Error).message);
              }
            }}
          />
          <button type="button" className="camera" aria-label="Thêm ảnh hóa đơn" onClick={() => picker.current?.click()}>
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
              <path d="M4 8h3.5L9 5.5h6L16.5 8H20v11H4z" />
              <circle cx="12" cy="13" r="3.4" />
            </svg>
          </button>
          <textarea
            aria-label="Tin nhắn cho trợ lý"
            placeholder="Ghi 850 yên ăn trưa…"
            rows={1}
            value={text}
            maxLength={5_000}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              // isComposing: Enter đang chọn chữ của bộ gõ tiếng Nhật/Việt, chưa phải gửi.
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void send(text);
              }
            }}
          />
          <button className="primary" disabled={busy || (!text.trim() && !photo)}>
            Gửi
          </button>
        </div>
      </form>
    </main>
  );
}

function Card(props: {
  app: string;
  title: string;
  details: string[];
  state: CardState;
  onConfirm: () => void;
  onDismiss: () => void;
  onUndo: () => Promise<void>;
}) {
  const { app, title, details, state } = props;
  const [undoing, setUndoing] = useState(false);
  const [undoError, setUndoError] = useState<string>();
  const open = state.step === "open" || state.step === "saving";
  return (
    <section className={open ? "card" : "card settled"} aria-label={title}>
      <small>{app}</small>
      <h2>{title}</h2>
      {open && details.length > 0 && (
        <ul>
          {details.map((d, i) => (
            <li key={i}>{d}</li>
          ))}
        </ul>
      )}
      {state.step === "open" && state.error && (
        <p className="error" role="alert">
          {state.error}
        </p>
      )}
      {open && (
        <div className="actions">
          <button className="primary" disabled={state.step === "saving"} onClick={props.onConfirm}>
            {state.step === "saving" ? "Đang ghi…" : "Xác nhận"}
          </button>
          <button disabled={state.step === "saving"} onClick={props.onDismiss}>
            Bỏ qua
          </button>
        </div>
      )}
      {state.step === "done" && (
        <>
          <p role="status">{state.message}</p>
          {undoError && (
            <p className="error" role="alert">
              {undoError}
            </p>
          )}
          <div className="actions">
            {state.href && (
              <a href={state.href} target="_blank" rel="noreferrer">
                Mở {app}
              </a>
            )}
            {state.undo && (
              <button
                disabled={undoing}
                onClick={async () => {
                  setUndoing(true);
                  setUndoError(undefined);
                  try {
                    await props.onUndo();
                  } catch (error) {
                    setUndoError((error as Error).message);
                  } finally {
                    setUndoing(false);
                  }
                }}
              >
                Hoàn tác
              </button>
            )}
          </div>
        </>
      )}
      {state.step === "undone" && <p role="status">{state.message}</p>}
      {state.step === "dismissed" && <p>Đã bỏ qua.</p>}
    </section>
  );
}
