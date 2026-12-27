/** Kiểu dùng chung giữa server và trình duyệt. */
export interface Proposal {
  /** Cũng là khóa chống ghi trùng: bấm lại hay gửi lại không ghi hai lần. */
  id: string;
  app: string;
  kind: string;
  title: string;
  details: string[];
  input: Record<string, unknown>;
}
export interface FormLink {
  app: string;
  title: string;
  href: string;
}
export interface ChatReply {
  message: string;
  proposals: Proposal[];
  links: FormLink[];
}
export interface Undo {
  kind: string;
  input: Record<string, unknown>;
}
export interface ExecuteReply {
  message: string;
  href: string | null;
  undo?: Undo;
}
export interface AppView {
  id: string;
  name: string;
  url: string;
  icon: string;
  about: string;
  color: string;
  examples: string[];
  /** App có cổng cho agent nhưng chưa đặt khóa. */
  needsKey: boolean;
}
