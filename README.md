# Teacher Schedule

Ứng dụng thời gian biểu giáo viên: lịch dạy, học sinh, điểm danh, học phí theo buổi, phiếu PDF và link lịch học cho phụ huynh.

## Chạy trên máy cá nhân (Windows)

Cần Node.js 20 trở lên. Mở `run-all.bat`: file này tự cài thư viện, chạy backend, frontend và tạo link Cloudflare nếu máy có `cloudflared`.

- Web: http://localhost:5173
- Kiểm tra backend: http://localhost:4000/api/health

Khi không có `DATABASE_URL`, dữ liệu nằm trong `backend/data/pgdata`. Sao lưu bằng cách tắt backend rồi chép thư mục này.

## Cấu hình backend

Chép `backend/.env.example` thành `backend/.env`, hoặc đặt trên hosting:

| Biến | Ý nghĩa |
| --- | --- |
| `DATABASE_URL` | Địa chỉ PostgreSQL. Bắt buộc khi chạy trên hosting. |
| `ADMIN_PASSWORD` | Mật khẩu trang quản lý. Bỏ trống thì ai có link web cũng vào được. |
| `PORT` | Cổng backend, mặc định 4000. |
| `APP_TIMEZONE` | Múi giờ, mặc định `Asia/Ho_Chi_Minh`. |

## Deploy

- Backend (Render): build `npm install`, start `npm start`, đặt `DATABASE_URL` và `ADMIN_PASSWORD`.
- Frontend (Vercel, Cloudflare Pages): build `npm run build`, thư mục `dist`, đặt `VITE_API_URL=https://ten-backend.onrender.com/api`.
- Deploy backend trước, frontend ngay sau đó: hai phần của bản này phải đi cùng nhau.

Bảng và cột mới được tự thêm khi backend khởi động. Nên sao lưu database trước lần nâng cấp đầu tiên.

## Kiểm tra

`cd backend` rồi `npm test`. Bài kiểm tra dùng database tạm, không đụng dữ liệu thật.
