import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/login-form";
import { authConfig } from "@/lib/env";
import { signedIn } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Đăng nhập" };

export default async function LoginPage() {
  if (await signedIn()) redirect("/");
  const config = authConfig();
  return (
    <main className="login">
      <h1>App của tôi</h1>
      <LoginForm setup={"error" in config ? config.error : null} />
    </main>
  );
}
