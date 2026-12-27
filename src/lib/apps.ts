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
  /** Bỏ trống nếu app không có cổng cho agent: agent chỉ mở app được. */
  envPrefix?: string;
  url: string;
  icon: string;
  /** Vài chữ dưới tên app ở màn chính. */
  about: string;
  /** Màu chủ đạo của app, để tô ô của app đó. */
  color: string;
  /** Câu gợi ý ở màn chính. */
  examples: string[];
}

export const APPS: AppEntry[] = [
  {
    id: "so_tien",
    name: "Sổ Tiền",
    handles: "tiền bạc: thu chi, chuyển tiền, hóa đơn, ngân sách, quỹ, vay nợ, gửi tiền về nhà",
    envPrefix: "SO_TIEN",
    url: "https://finance-manager-three-red.vercel.app",
    icon: "/apps/so-tien.png",
    about: "Quản lý thu chi",
    color: "#1d7a70",
    examples: ["Ghi 850 yên ăn trưa hôm nay", "Ngân sách tháng này còn bao nhiêu?"],
  },
  {
    id: "kotoba",
    name: "Kotoba",
    handles: "học tiếng Nhật: từ vựng, tập từ, thẻ ôn, tiến độ học",
    envPrefix: "KOTOBA",
    url: "https://new-kotoba.vercel.app",
    icon: "/apps/kotoba.png",
    about: "Học tiếng Nhật",
    color: "#5a4ee6",
    examples: ["Thêm từ 締め切り vào Kotoba"],
  },
  {
    id: "aws_quiz",
    name: "AWS Quiz",
    handles: "luyện thi chứng chỉ AWS: tiến độ làm đề, câu sai, cheatsheet, mở đề hoặc thi thử",
    envPrefix: "AWS_QUIZ",
    url: "https://aws-quiz-chi.vercel.app",
    icon: "/apps/aws-quiz.png",
    about: "Luyện đề AWS",
    color: "#e07a10",
    examples: ["Tôi sai nhiều nhất ở phần nào của AWS?"],
  },
  {
    id: "tabicho",
    name: "Tabichō",
    handles: "sổ du lịch Nhật Bản: nơi đã ghé, chuyến đi, goshuin, chi phí chuyến đi",
    url: "https://tabicho-mu.vercel.app",
    icon: "/apps/tabicho.png",
    about: "Sổ tay du lịch",
    color: "#2b7de0",
    examples: [],
  },
];
