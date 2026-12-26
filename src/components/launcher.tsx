import type { AppView } from "@/lib/types";

/** Icon mở thẳng từng app. */
export function Launcher({ apps }: { apps: AppView[] }) {
  return (
    <ul className="launcher">
      {apps.map((app) => (
        <li key={app.id}>
          <a href={app.url} target="_blank" rel="noreferrer">
            {/* eslint-disable-next-line @next/next/no-img-element -- icon nhỏ, không cần tối ưu */}
            <img src={app.icon} alt="" width={44} height={44} />
            <span>
              <strong>{app.name}</strong>
              {!app.connected && <small>Agent chưa có khóa</small>}
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
}
