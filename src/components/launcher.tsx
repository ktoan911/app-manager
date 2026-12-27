import type { CSSProperties } from "react";
import type { AppView } from "@/lib/types";

export function AppIcon({ app, size }: { app: AppView | undefined; size: number }) {
  if (!app) return null;
  // eslint-disable-next-line @next/next/no-img-element -- icon nhỏ, không cần tối ưu
  return <img className="app-icon" src={app.icon} alt="" width={size} height={size} />;
}

/** Màn chính: mỗi app một ô lớn mang màu của app, bấm là mở. */
export function Launcher({ apps }: { apps: AppView[] }) {
  return (
    <ul className="launcher">
      {apps.map((app) => (
        <li key={app.id}>
          <a href={app.url} target="_blank" rel="noreferrer" style={{ "--app": app.color } as CSSProperties}>
            <AppIcon app={app} size={60} />
            <span>
              <strong>{app.name}</strong>
              <small>{app.connected ? app.about : "Agent chưa có khóa"}</small>
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
}

/** Khi đang trò chuyện: các icon thu nhỏ trên thanh đầu trang. */
export function AppDock({ apps }: { apps: AppView[] }) {
  return (
    <nav className="dock" aria-label="Mở app">
      {apps.map((app) => (
        <a key={app.id} href={app.url} target="_blank" rel="noreferrer" aria-label={`Mở ${app.name}`}>
          <AppIcon app={app} size={34} />
        </a>
      ))}
    </nav>
  );
}
