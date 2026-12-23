# Website Quản lý Bán hàng Mini

Ứng dụng quản lý bán hàng và tồn kho dành cho cửa hàng bán lẻ quy mô nhỏ (1 cửa hàng, 1 kho, bán trực tiếp tại quầy, thanh toán ngay).

## Công nghệ sử dụng

- **Frontend:** React 19 (Vite), Tailwind CSS, React Router v7, Axios, Recharts, Lucide React
- **Backend:** Node.js, Express.js (kiến trúc 3 lớp: `routes` → `middlewares` → `controllers` → `services` → `Prisma Client`)
- **Database & ORM:** MySQL 8.0, Prisma ORM (`10 bảng` ánh xạ `camelCase` ↔ `snake_case`, kèm ràng buộc `CHECK` ở mức cơ sở dữ liệu)
- **Bảo mật & Xác thực:** `bcrypt`, `jsonwebtoken` (JWT), phân quyền RBAC (`ADMIN`, `STAFF`)

## Cấu trúc thư mục

```text
.
├── backend/
│   ├── prisma/
│   │   ├── migrations/
│   │   │   ├── migration_lock.toml
│   │   │   └── 20260101000000_init/migration.sql
│   │   ├── schema.prisma
│   │   └── seed.js
│   ├── src/
│   │   ├── config/         # Cấu hình env & Prisma Client
│   │   ├── middlewares/    # JWT auth, RBAC, input validation, error handler
│   │   ├── controllers/    # Tiếp nhận HTTP request & trả response
│   │   ├── services/       # Xử lý nghiệp vụ & Prisma $transaction
│   │   ├── routes/         # Khai báo RESTful API endpoints
│   │   ├── utils/          # AppError, phân trang, sinh mã chứng từ
│   │   ├── app.js
│   │   └── server.js
│   ├── .env.example
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── components/     # Layout sidebar động theo vai trò, Modal, ConfirmDialog, Pagination...
│   │   ├── context/        # AuthContext, ToastContext
│   │   ├── pages/          # Đầy đủ các màn hình bán hàng, kho, khách hàng, báo cáo, tài khoản
│   │   ├── services/       # Axios instance kèm interceptor gắn JWT & xử lý 401
│   │   └── utils/          # Định dạng tiền tệ VNĐ, ngày giờ
│   ├── .env.example
│   └── package.json
├── postman_collection.json # Bộ kiểm thử API luồng chính & ca ngoại lệ
└── README.md
```

## Hướng dẫn cài đặt và khởi chạy

### Yêu cầu môi trường

- **Node.js** >= 18 (khuyến nghị LTS 20/22/24)
- **MySQL Server 8.0+** đang chạy trên máy

---

### Bước 1: Tạo cơ sở dữ liệu MySQL

Đăng nhập MySQL (bằng MySQL Workbench, DBeaver hoặc CLI) và tạo database trống:

```sql
CREATE DATABASE IF NOT EXISTS mini_sales_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
```

---

### Bước 2: Cấu hình và chạy Backend

1. Di chuyển vào thư mục `backend` và cài đặt thư viện:
   ```bash
   cd backend
   npm install
   ```

2. Tạo file `.env` từ file mẫu `.env.example`:
   ```bash
   cp .env.example .env
   ```
   *(Trên Windows PowerShell: `Copy-Item .env.example .env`)*

3. Mở `backend/.env` và cập nhật đúng thông tin kết nối MySQL của bạn:
   ```env
   PORT=5000
   NODE_ENV=development
   DATABASE_URL="mysql://root:MAT_KHAU_MYSQL_CUA_BAN@localhost:3306/mini_sales_db"
   JWT_SECRET="mot_chuoi_bi_mat_dai_va_ngau_nhien_toi_thieu_32_ky_tu"
   JWT_EXPIRES_IN="12h"
   CORS_ORIGIN="http://localhost:5173"
   LOW_STOCK_THRESHOLD=10
   ```

4. Chạy migration Prisma (tạo đủ 10 bảng, các index, khóa ngoại và ràng buộc `CHECK` trong MySQL 8.0) và sinh Prisma Client:
   ```bash
   npx prisma migrate deploy
   npx prisma generate
   ```
   *(Hoặc dùng `npx prisma migrate dev` nếu bạn muốn tạo thêm migration trong quá trình phát triển).*

5. Nạp dữ liệu mẫu (`seed.js`):
   ```bash
   npm run prisma:seed
   ```

6. Khởi chạy server Backend:
   ```bash
   npm run dev
   ```
   API sẽ chạy tại: `http://localhost:5000/api` (kiểm tra nhanh tại `GET http://localhost:5000/api/health`).

---

### Bước 3: Cấu hình và chạy Frontend

1. Mở terminal mới, di chuyển vào thư mục `frontend` và cài đặt thư viện:
   ```bash
   cd frontend
   npm install
   ```

2. Tạo file `.env` từ file mẫu `.env.example`:
   ```bash
   cp .env.example .env
   ```
   *(Trên Windows PowerShell: `Copy-Item .env.example .env`)*

3. Khởi chạy giao diện phát triển:
   ```bash
   npm run dev
   ```
   Truy cập ứng dụng tại: `http://localhost:5173`.

---

## Tài khoản đăng nhập mẫu (sau khi chạy seed)

| Vai trò | Tên đăng nhập | Mật khẩu | Ghi chú |
| :--- | :--- | :--- | :--- |
| **ADMIN** | `admin` | `admin123` | Toàn quyền hệ thống, xem thống kê doanh thu |
| **STAFF** | `staff1` | `staff123` | Bán hàng, nhập kho, chỉ thao tác đơn hàng của chính mình |
| **STAFF** | `staff2` | `staff123` | Dùng để kiểm thử phân quyền chéo giữa các nhân viên |

Dữ liệu mẫu đi kèm:
- 5 danh mục, 10 sản phẩm (gồm 9 sản phẩm `ACTIVE` và 1 sản phẩm `INACTIVE` mã `OLD-001` để test chặn bán/nhập hàng ngừng kinh doanh, có sản phẩm sắp hết hàng để hiển thị cảnh báo).
- 3 nhà cung cấp, 4 khách hàng (gồm 1 khách chưa có đơn để test xóa khách hàng bởi ADMIN).
- 2 phiếu nhập kho, 8 đơn hàng đủ cả 3 trạng thái (`PENDING`, `CONFIRMED`, `CANCELLED` kèm hoàn kho) và lịch sử biến động kho đầy đủ (`IMPORT`, `SALE`, `CANCEL_RETURN`).

---

## Kiểm thử API bằng Postman

1. Mở **Postman** → chọn **Import** → chọn file `postman_collection.json` ở thư mục gốc.
2. Đảm bảo Backend đang chạy tại `http://localhost:5000`.
3. Chạy tuần tự toàn bộ Collection bằng **Collection Runner** để kiểm tra tự động:
   - Đăng nhập `admin`, `staff1`, `staff2`, sai mật khẩu (`401`), chưa đăng nhập (`401`).
   - Cấm sửa trực tiếp `stockQuantity` ở API cập nhật sản phẩm (`400`).
   - Cấm xóa danh mục đang có sản phẩm (`409`).
   - Đặt vượt tồn kho (`400`), đặt/nhập sản phẩm `INACTIVE` (`400`).
   - Tạo đơn `PENDING` → Xác nhận đơn (`CONFIRMED`, trừ kho bằng conditional update) → Hủy đơn (`CANCELLED`, hoàn kho) → Hủy lần 2 (`409`, cấm hoàn kho hai lần).
   - `staff2` xem/xác nhận/hủy đơn của `staff1` (`403`).
   - `staff1` gọi các API chỉ dành cho `ADMIN` (`/api/users`, thêm danh mục, xóa khách hàng, thêm NCC, thống kê doanh thu) (`403`).
   - Báo cáo doanh thu hợp lệ (`200`) và sai khoảng ngày `fromDate > toDate` (`400`).
