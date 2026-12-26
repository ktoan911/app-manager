/**
 * Danh sách app con. Thêm app mới: thêm một mục ở đây, đặt `<envPrefix>_KEY` trên Vercel, và app đó
 * có `POST /api/agent` theo giao thức agent/v1 (README). Không cần sửa chỗ nào khác.
 */
export interface AppEntry {
  /** Chữ thường, số và "_" (đứng trước tên công cụ khi đưa cho AI). */
  id: string;
  name: string;
  /** Việc app này lo; agent dựa vào câu này để chọn app. */
  handles: string;
  envPrefix: string;
  url: string;
  icon: string;
}

export const APPS: AppEntry[] = [
  {
    id: "so_tien",
    name: "Sổ Tiền",
    handles: "tiền bạc: thu chi, chuyển tiền, hóa đơn, ngân sách, quỹ, vay nợ, gửi tiền về nhà",
    envPrefix: "SO_TIEN",
    url: "https://finance-manager-three-red.vercel.app",
    icon: "/apps/so-tien.png",
  },
  {
    id: "kotoba",
    name: "Kotoba",
    handles: "học tiếng Nhật: từ vựng, tập từ, thẻ ôn, tiến độ học",
    envPrefix: "KOTOBA",
    url: "https://new-kotoba.vercel.app",
    icon: "/apps/kotoba.png",
  },
];
