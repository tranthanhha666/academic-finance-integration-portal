# BÁO CÁO BÀI TẬP LỚN
## Môn: Nhập Môn Tích Hợp Hệ Thống (`RIPT1305-20261-03`)
### Chủ đề 04: Tích Hợp Ứng Dụng Thông Qua REST API Và Cổng Thông Tin Portal

- **Học viện:** Học viện Công nghệ Bưu chính Viễn thông (PTIT)
- **Giảng viên hướng dẫn:** Nguyễn Huy Trung
- **Nhóm thực hiện:** Nhóm 18 (Hà Nội – 2026)

---

## Thông Tin Nhóm Thực Hiện (Nhóm 18)

| STT | Họ và tên | Mã sinh viên | Nhiệm vụ chính |
| :---: | :--- | :--- | :--- |
| 1 | **Trần Hải Đăng** *(Nhóm trưởng)* | `B24DCCC049` | Kiến trúc tổng thể, chốt `API_CONTRACT.md`, xây dựng & kiểm thử **Academic API (`:5001`)** |
| 2 | **Trần Văn Hùng** | `B24DCCC138` | Xây dựng & kiểm thử **Finance API (`:5002`)**, thiết kế `finance.db`, thanh toán & thống kê |
| 3 | **Trịnh Duy Tuyên** | `B24DCCC283` | Xây dựng **Portal BFF (`:5000`)** (Resilience, Tracing) và **React SPA** (luồng đóng học phí) |
| 4 | **Võ Kim Tuấn Anh** | `B24DCCC029` | Kiểm thử tích hợp Postman, kịch bản lỗi, sơ đồ luồng & tổng hợp báo cáo |

---

## Chương 1. Cơ Sở Lý Thuyết

### 1.1. Tích hợp giao diện ứng dụng (Application Interface Integration) & REST API
- **Application Interface Integration** là phương pháp kết nối các hệ thống phần mềm độc lập thông qua giao diện lập trình ứng dụng (API) do từng hệ thống cung cấp, thay vì chia sẻ trực tiếp cơ sở dữ liệu nội bộ.
- **REST (Representational State Transfer)** sử dụng giao thức HTTP phi trạng thái (*stateless*), coi dữ liệu là các tài nguyên (*resources*) định danh qua URI (như `/api/students/SV001`, `/api/tuition/SV002`) và trao đổi thông điệp bằng **JSON**.

### 1.2. HTTP Methods, Tính Lũy Đẳng & Mã Trạng Thái HTTP
- **`GET`**: Truy vấn tài nguyên (an toàn, *idempotent*), cho phép BFF thử lại khi gặp lỗi mạng hoặc `5xx`.
- **`POST`**: Tạo mới tài nguyên hoặc ghi nhận giao dịch đóng học phí. Vì gửi lại có thể tạo giao dịch trùng, Portal BFF **tắt tự động retry** cho `POST` và hỗ trợ header **`Idempotency-Key`** chống ghi trùng.
- **`PATCH` / `DELETE`**: Cập nhật một phần hoặc xóa tài nguyên khi cần quản trị.
- **Mã trạng thái HTTP sử dụng:** `200 OK`, `201 Created`, `400 Bad Request`, `401 Unauthorized` (thiếu/sai `X-Service-Key`), `404 Not Found`, `409 Conflict` (trùng mã hoặc xung đột `Idempotency-Key`), `500 Internal Server Error`, `503 Service Unavailable`, `504 Gateway Timeout`.

### 1.3. Phân Biệt 3 Phương Pháp Tích Hợp Hệ Thống

| Tiêu chí | Truy cập trực tiếp CSDL (Shared DB) | Tích hợp qua REST API (API Integration) | Tích hợp hiển thị tại Portal (BFF / UI Aggregation) |
| :--- | :--- | :--- | :--- |
| **Cơ chế** | Đọc/ghi trực tiếp vào bảng của hệ thống khác. | Giao tiếp qua HTTP Endpoint và hợp đồng JSON. | BFF gọi nhiều API song song và hợp nhất trên 1 giao diện. |
| **Ghép nối** | Rất chặt (*tight coupling*). | Lỏng lẻo (*loose coupling*). | Phụ thuộc hợp đồng API, tách biệt hoàn toàn với CSDL. |
| **Áp dụng** | **Không dùng** (`academic.db` và `finance.db` tách rời). | Kết nối **Portal BFF** với **Academic API** & **Finance API**. | **React SPA (`:5000`)** hiển thị hồ sơ, học phần và học phí. |

---

## Chương 2. Phân Tích Bài Toán & Thiết Kế Kiến Trúc

### 2.1. Kiến trúc tổng thể & Nguyên tắc Database-per-Service
Hệ thống gồm 3 dịch vụ TypeScript/Node.js 24 độc lập (tổ chức 3 tầng `Route → Service → Repository`, validation bằng **Zod**, tài liệu **Swagger UI** tại `/docs` trên cả 3 cổng):
1. **Academic API (`:5001`):** Quản lý `academic.db` (bảng `students`, `enrollments` với khóa ngoại `ON DELETE CASCADE`). Khi tạo sinh viên mới (`POST /api/students`), nếu cấu hình `FINANCE_WEBHOOK_URL`, hệ thống phát sự kiện `student.created` sang Finance API.
2. **Finance API (`:5002`):** Quản lý `finance.db` (bảng `tuition_accounts`, `payment_transactions`, `idempotency_keys`). Tính `paid`, `remaining`, `status` (`PAID`/`PARTIAL`/`UNPAID`) an toàn trong transaction `BEGIN IMMEDIATE` và hỗ trợ `Idempotency-Key`.
3. **Portal BFF & React SPA (`:5000`):**
   - Kiểm tra định dạng `^SV\d{3}$`, gắn **`X-Correlation-ID`**, gửi **`X-Service-Key`** khi bật bảo mật nội bộ, gọi song song 2 API qua `Promise.all`.
   - Tích hợp **Timeout (`2500ms`)**, **Retry (`1` lần `200ms` chỉ cho `GET`)**, **Circuit Breaker (`3` lỗi → `OPEN` `15s` → `HALF_OPEN` → `CLOSED`)** và **Graceful Degradation**.
   - Giao diện React hiển thị hồ sơ học tập kèm bảng học phần **`enrollments`**, tình trạng học phí + lịch sử giao dịch, **thống kê toàn trường (`/summary`)**, form đóng học phí gửi kèm `Idempotency-Key` và **JSON Inspector**.

*(Sơ đồ chi tiết xem tại [architecture-and-flows.md](./diagrams/architecture-and-flows.md).)*

### 2.2. Danh sách API Endpoints (22 Endpoints)

| Dịch vụ | Method & Endpoint | Chức năng | Mã HTTP |
| :--- | :--- | :--- | :--- |
| **Academic (`:5001`)** | `GET /api/health` | Kiểm tra sức khỏe service & SQLite | `200` |
| | `GET /api/students` | Danh sách SV (`?q=`, `?status=`, phân trang) | `200` |
| | `GET /api/students/summary` | Thống kê số lượng SV & GPA trung bình | `200` |
| | `GET /api/students/:id` | Chi tiết hồ sơ SV kèm `enrollments` | `200`, `400`, `404` |
| | `POST /api/students` | Tạo mới hồ sơ SV (phát webhook `student.created`) | `201`, `400`, `409` |
| | `PATCH /api/students/:id` | Cập nhật lớp, trạng thái, GPA, tín chỉ | `200`, `400`, `404` |
| | `POST /api/students/:id/enrollments` | Đăng ký học phần mới (chặn trùng) | `201`, `400`, `404`, `409` |
| | `DELETE /api/students/:id` | Xóa hồ sơ sinh viên (cascade enrollments) | `200`, `400`, `404` |
| **Finance (`:5002`)** | `GET /api/health` | Kiểm tra sức khỏe service & SQLite | `200` |
| | `GET /api/tuition/summary` | Thống kê công nợ `PAID`/`PARTIAL`/`UNPAID` | `200` |
| | `GET /api/tuition/:id` | Tra cứu học phí & lịch sử giao dịch | `200`, `400`, `404` |
| | `POST /api/tuition` | Khởi tạo tài khoản học phí | `201`, `400`, `409` |
| | `PATCH /api/tuition/:id` | Cập nhật học kỳ / tổng học phí (`total >= paid`) | `200`, `400`, `404` |
| | `DELETE /api/tuition/:id` | Xóa tài khoản học phí & giao dịch liên quan | `200`, `400`, `404` |
| | `POST /api/tuition/:id/payments` | Đóng học phí (hỗ trợ `Idempotency-Key`) | `201`, `400`, `404`, `409` |
| | `POST /api/events/student-created` | Nhận sự kiện từ Academic để tự tạo tài khoản học phí | `200`, `201`, `400` |
| **Portal (`:5000`)** | `GET /api/health` | Kiểm tra trạng thái Portal BFF | `200` |
| | `GET /api/system/status` | Trạng thái `UP/DOWN`, độ trễ & Circuit Breaker | `200` |
| | `GET /api/portal/summary` | Tổng hợp thống kê Academic & Finance | `200` |
| | `GET /api/portal/students` | Tìm kiếm / lọc danh sách sinh viên qua BFF | `200` |
| | `GET /api/portal/students/:id` | Tổng hợp song song hồ sơ + học phí | `200`, `400` |
| | `POST /api/portal/tuition/:id/payments` | Chuyển tiếp đóng học phí (NO retry, kèm `Idempotency-Key`) | `201`, `400`, `404`, `409`, `503` |

*(Khi cấu hình biến môi trường `SERVICE_API_KEY`, các endpoint `/api/*` trừ `/api/health` và `/docs` của Academic & Finance yêu cầu header `X-Service-Key`, nếu thiếu trả `401 UNAUTHORIZED`.)*

### 2.3. Bộ dữ liệu giả lập chuẩn
- `SV001` (Nguyễn Văn An — `Đang học` — `PAID` `12.000.000đ`)
- `SV002` (Trần Thị Bình — `Đang học` — `PARTIAL` `5.000.000 / 12.000.000đ`, còn nợ `7.000.000đ`)
- `SV003` (Lê Hoàng Cường — `Bảo lưu` — `UNPAID` `0 / 10.000.000đ`)
- `SV004` (Chưa có trong `academic.db`, có trong `finance.db` với `PAID` `11.000.000đ` — kiểm thử kịch bản lệch dữ liệu)

---

## Chương 3. Kết Quả Kiểm Thử & Minh Chứng

### 3.1. Kết quả kiểm thử tự động (`npm test` — 38/38 PASS)

| Workspace | Số test | Nội dung kiểm thử đã xác minh | Kết quả |
| :--- | :---: | :--- | :---: |
| `academic-api` | **14/14** | `GET /api/health` + `x-correlation-id`, `/summary`, `/students/SV001`, `400`/`404`, tìm kiếm/lọc, `POST`/`PATCH`/`DELETE /api/students`, `POST /enrollments` (`409`), xác thực `X-Service-Key` (`401`) & phát webhook `student.created` | **PASS** |
| `finance-api` | **16/16** | `PAID`/`PARTIAL`/`UNPAID`, thanh toán `SV002`, chặn đóng vượt `400 OVERPAYMENT_NOT_ALLOWED`, `Idempotency-Key` replay (`x-idempotency-replayed: true`) & xung đột `409`, `POST`/`PATCH`/`DELETE /api/tuition`, `POST /api/events/student-created`, `X-Service-Key` (`401`) | **PASS** |
| `portal` | **8/8** | `CircuitBreaker` (`CLOSED → OPEN → HALF_OPEN → CLOSED`), `retryWithBackoff`, `getJson` retry `5xx` & `504`/`503 CIRCUIT_OPEN`, `postJson` không retry thanh toán, `PortalAggregatorService` partial degradation, HTTP routes & Swagger `/docs/json` | **PASS** |

### 3.2. Minh chứng Postman & Portal UI
- **Postman (`200`, `404`, `400`):**
  ![Minh chứng HTTP 200](./screenshots/02-postman-200-sv001.png)
  ![Minh chứng HTTP 404](./screenshots/03-postman-404-sv999.png)
  ![Minh chứng HTTP 400](./screenshots/04-postman-400-invalid.png)
- **Kiểm thử lệch dữ liệu (`SV004`):** Academic trả `404 STUDENT_NOT_FOUND`, Finance vẫn trả `200 PAID`.
  ![Minh chứng lệch dữ liệu SV004](./screenshots/05-portal-sv004-mismatch.png)
- **Tắt Finance API (`:5002`) & Circuit Breaker (`OPEN` → `CLOSED`):**
  ![Minh chứng Finance API ngừng hoạt động](./screenshots/06-portal-finance-down-503.png)
  ![Minh chứng Circuit Breaker OPEN](./screenshots/07-portal-circuit-open.png)
  ![Minh chứng phục hồi Circuit Breaker](./screenshots/08-portal-circuit-recovered.png)

---

## Chương 4. Kết Luận & Đóng Gói Triển Khai

Hệ thống đã hoàn thiện đầy đủ các yêu cầu của **Chủ đề 04** và bổ sung các cơ chế sẵn sàng cho môi trường thực tế:
- Tách biệt hoàn toàn dữ liệu (`academic.db`, `finance.db`), chuẩn hóa hợp đồng REST/JSON trên **22 endpoint** kèm Swagger `/docs` ở cả 3 thành phần.
- Bảo vệ luồng gọi bằng **Timeout, Retry chọn lọc, Circuit Breaker, Graceful Degradation**, truy vết **`X-Correlation-ID`**, xác thực **`X-Service-Key`**, chống ghi trùng **`Idempotency-Key`** và đồng bộ sự kiện **`student.created`**.
- Đóng gói triển khai nhanh bằng **`Dockerfile`** và **`docker-compose.yml`** (`docker compose up --build`), kèm bộ kiểm thử tự động **38/38 test PASS**.
