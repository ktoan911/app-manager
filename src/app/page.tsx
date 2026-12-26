import { redirect } from "next/navigation";
import { Assistant } from "@/components/assistant";
import { LogoutButton } from "@/components/logout-button";
import { appViews } from "@/lib/env";
import { signedIn } from "@/lib/session";

export const dynamic = "force-dynamic";

/** `/?q=…` điền sẵn ô nhập (Phím tắt trên iPhone dùng được); không tự gửi. */
export default async function Home({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  if (!(await signedIn())) redirect("/login");
  const { q } = await searchParams;
  return (
    <div className="shell">
      <header className="top">
        <strong>App của tôi</strong>
        <LogoutButton />
      </header>
      <Assistant apps={appViews()} draft={typeof q === "string" ? q.slice(0, 2_000) : ""} />
    </div>
  );
}
