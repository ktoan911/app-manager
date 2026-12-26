"use client";

import { api } from "./api";
import { clearChat } from "./chat-store";

export function LogoutButton() {
  return (
    <button
      className="quiet"
      onClick={async () => {
        await api("/api/logout").catch(() => undefined);
        clearChat();
        location.assign("/login");
      }}
    >
      Đăng xuất
    </button>
  );
}
