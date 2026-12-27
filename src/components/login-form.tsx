"use client";

import { useState } from "react";
import { api } from "./api";

export function LoginForm({ setup }: { setup: string | null }) {
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(setup);

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError(null);
        try {
          await api("/api/login", { password });
          location.assign("/");
        } catch (err) {
          setError((err as Error).message);
          setBusy(false);
        }
      }}
    >
      <input
        id="password"
        aria-label="Mật khẩu"
        placeholder="Mật khẩu"
        type="password"
        autoComplete="current-password"
        required
        value={password}
        onChange={(e) => setPassword(e.target.value)}
      />
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <button className="primary" disabled={busy}>
        {busy ? "Đang vào…" : "Đăng nhập"}
      </button>
    </form>
  );
}
