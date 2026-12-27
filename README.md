# App manager

Một web app cho iPhone: icon của các app cá nhân, và một agent. Bạn nhắn một câu, agent chọn đúng app rồi làm trên app đó, hoặc đọc số liệu từ app đó để trả lời.

- **Hỏi** ("ngân sách tháng này còn bao nhiêu?", "từ nào tôi hay quên?"): agent đọc từ app và trả lời.
- **Ghi** ("ghi 850 yên ăn trưa"): agent tạo một thẻ. Chỉ khi bấm **Xác nhận** thì app mới ghi; ghi xong có nút **Hoàn tác** nếu app hỗ trợ.
- **Ảnh hóa đơn**: gửi thẳng cho app nhận ảnh (Sổ Tiền).

App này không có cơ sở dữ liệu. Dữ liệu và mọi phép tính nằm ở từng app; lịch sử trò chuyện chỉ lưu trong trình duyệt. Tin nhắn và số liệu mà agent đọc được gửi tới DeepInfra để AI xử lý.

## Đưa lên Vercel

1. Vercel → Add New → Project → chọn repo này.
2. Đặt biến môi trường (Production):

| Biến | Giá trị |
| --- | --- |
| `HUB_PASSWORD` | mật khẩu đăng nhập, ít nhất 12 ký tự |
| `HUB_SESSION_SECRET` | `openssl rand -hex 32` |
| `DEEPINFRA_API_KEY` | khóa DeepInfra |
| `SO_TIEN_KEY` | cùng giá trị với `HUB_API_KEY` đặt ở Sổ Tiền |
| `KOTOBA_KEY` | tạo trong Kotoba: Cài đặt → Kết nối app quản lý → Tạo khóa |
| `AWS_QUIZ_KEY` | cùng giá trị với `HUB_API_KEY` đặt ở AWS Quiz |

Tùy chọn: `DEEPINFRA_MODEL`, `HUB_TZ` (mặc định `Asia/Tokyo`), `SO_TIEN_URL`, `KOTOBA_URL`, `AWS_QUIZ_URL`. Đổi biến xong phải Redeploy.

3. Mở địa chỉ trên iPhone bằng Safari → Chia sẻ → Thêm vào MH chính.

Thiếu khóa của app nào thì icon app đó vẫn mở được, chỉ là agent không thao tác được trên app đó.

## Thêm một app

1. App đó mở `POST /api/agent` theo giao thức dưới đây.
2. Thêm một mục vào `src/lib/apps.ts` và icon vào `public/apps/`.
3. Đặt `<envPrefix>_KEY` trên Vercel.

App không có máy chủ (như Tabichō, dữ liệu nằm trên từng máy) thì bỏ `envPrefix`: app vẫn có ô ở màn chính và agent mở được, nhưng không đọc hay ghi dữ liệu trong đó.

## Giao thức `agent/v1`

`POST /api/agent`, `Authorization: Bearer <khóa>`, thân JSON có `op` và `tz` (múi giờ IANA).

| `op` | Gửi | Trả về |
| --- | --- | --- |
| `manifest` | | `protocol`, `instructions` (lời dặn cho AI), `tools[]` (`name`, `description`, `parameters`), `image?` |
| `call` | `tool`, `args` | `{type:"data",data}`, `{type:"proposal",proposal}` hoặc `{type:"link",title,href}`; không bao giờ ghi |
| `execute` | `kind`, `input`, `idempotencyKey` (UUID) | `message`, `href?`, `undo?`; gửi lại cùng khóa không ghi hai lần |
| `undo` | `kind`, `input` lấy từ `undo` | `message` |
| `image` | `image` (data URL), `text` | `message`, `proposals[]`; chỉ khi manifest có `image` |

`proposal` gồm `kind`, `title`, `details[]`, `input`. Lỗi: mã HTTP khác 2xx và `{error:{code,message}}`.

## Phát triển

Cần Node 24 và pnpm. Chép `.env.example` thành `.env.local`, rồi:

```
pnpm install
pnpm dev
pnpm typecheck && pnpm test && pnpm build
```
