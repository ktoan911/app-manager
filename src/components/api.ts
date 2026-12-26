"use client";

/** Gọi API của hub; lỗi luôn là câu tiếng Việt hiện được cho người dùng. */
export async function api<T>(path: string, body: unknown = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error("Không có mạng. Hãy thử lại.");
  }
  const data = (await res.json().catch(() => null)) as (T & { error?: string }) | null;
  if (res.status === 401 && path !== "/api/login") location.assign("/login");
  if (!res.ok || !data) throw new Error(data?.error ?? "App quản lý gặp lỗi. Hãy thử lại.");
  return data;
}
