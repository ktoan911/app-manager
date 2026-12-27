"use client";

import { useEffect, useRef, useState } from "react";
import type { AppView, ChatReply, ExecuteReply } from "@/lib/types";
import { api } from "./api";
import { clearChat, historyOf, loadChat, saveChat, splitPending, type CardState, type Entry } from "./chat-store";
import { CameraIcon, CheckIcon, ComposeIcon, SendIcon } from "./icons";
import { AppDock, AppIcon, Launcher } from "./launcher";
import { LogoutButton } from "./logout-button";
import { shrinkPhoto } from "./photo";

export function Assistant({ apps, draft }: { apps: AppView[]; draft: string }) {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [text, setText] = useState(draft);
  const [photo, setPhoto] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string>();
  /** Đã đọc cuộc trò chuyện cũ; trước đó chưa biết nên hiện màn chính hay khung chat. */
  const [ready, setReady] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const { entries: old, pending } = splitPending(loadChat());
    setEntries(old);
    setText((typed) => typed || pending);
    setReady(true);
  }, []);
  useEffect(() => {
    if (ready) saveChat(entries);
  }, [entries, ready]);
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
      setText((typed) => [content, typed].filter(Boolean).join("\n"));
      setPhoto((picked) => picked ?? image);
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

  const appOf = (id: string) => apps.find((a) => a.id === id);
  const nameOf = (id: string) => appOf(id)?.name ?? id;
  const chatting = entries.length > 0 || busy;

  return (
    <main className={ready ? "shell" : "shell loading"}>
      {chatting ? (
        <header className="bar">
          <AppDock apps={apps} />
          <button
            className="new-chat"
            disabled={busy}
            onClick={() => {
              clearChat();
              setEntries([]);
            }}
          >
            <ComposeIcon />
            Chat mới
          </button>
        </header>
      ) : (
        <header className="title">
          <h1>App của tôi</h1>
          <LogoutButton />
        </header>
      )}

      {!chatting ? (
        <div className="home">
          <Launcher apps={apps} />
          <section>
            <h2>Thử nhắn</h2>
            <ul className="list">
              {apps.flatMap((app) =>
                app.examples.map((example) => (
                  <li key={example}>
                    <button
                      onClick={() => {
                        setText(example);
                        box.current?.focus();
                      }}
                    >
                      <AppIcon app={app} size={30} />
                      <span>{example}</span>
                    </button>
                  </li>
                )),
              )}
            </ul>
          </section>
        </div>
      ) : (
        <div className="thread">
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
                  app={appOf(proposal.app)}
                  name={nameOf(proposal.app)}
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
                  <AppIcon app={appOf(l.app)} size={30} />
                  <span>
                    {l.title}
                    <small>Mở {nameOf(l.app)}</small>
                  </span>
                </a>
              ))}
            </article>
          ))}
          {busy && (
            <p className="thinking" role="status">
              <i />
              <i />
              <i />
              <span className="sr">Đang làm…</span>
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
            <button type="button" onClick={() => setPhoto(undefined)}>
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
            <CameraIcon />
          </button>
          <textarea
            ref={box}
            aria-label="Tin nhắn cho trợ lý"
            placeholder="Nhắn việc cần làm"
            rows={1}
            value={text}
            maxLength={5_000}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              // Enter đang chọn chữ của bộ gõ tiếng Nhật/Việt, chưa phải gửi. Safari báo isComposing trễ, chỉ keyCode 229 là đúng.
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && e.keyCode !== 229) {
                e.preventDefault();
                void send(text);
              }
            }}
          />
          <button className="primary send" aria-label="Gửi" disabled={busy || (!text.trim() && !photo)}>
            <SendIcon />
          </button>
        </div>
      </form>
    </main>
  );
}

function Card(props: {
  app: AppView | undefined;
  name: string;
  title: string;
  details: string[];
  state: CardState;
  onConfirm: () => void;
  onDismiss: () => void;
  onUndo: () => Promise<void>;
}) {
  const { app, name, title, details, state } = props;
  const [undoing, setUndoing] = useState(false);
  const [undoError, setUndoError] = useState<string>();
  const open = state.step === "open" || state.step === "saving";
  return (
    <section className={open ? "card" : "card settled"} aria-label={title}>
      <header>
        <AppIcon app={app} size={24} />
        {name}
        {state.step === "done" && (
          <span className="tick">
            <CheckIcon />
          </span>
        )}
      </header>
      <h2>{title}</h2>
      {open && details.length > 0 && (
        <ul>
          {details.map((d, i) => (
            <Detail key={i} line={d} />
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
                Mở {name}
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

/** "• Ăn uống: ¥850" thành hai cột như hóa đơn; dòng khác giữ nguyên chữ. */
function Detail({ line }: { line: string }) {
  const text = line.replace(/^•\s*/, "");
  const pair = /^([^:]{1,28}): ([^:]{1,24})$/.exec(text);
  if (!pair) return <li>{text}</li>;
  return (
    <li className="pair">
      <span>{pair[1]}</span>
      <b>{pair[2]}</b>
    </li>
  );
}
