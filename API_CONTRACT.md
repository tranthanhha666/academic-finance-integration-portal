# Hợp đồng API (API Contract) — Chủ đề 4: Tích hợp ứng dụng qua REST API & Portal

Tài liệu này là chuẩn chung để cả nhóm 4 người code song song **Academic API**, **Finance API** và **Portal** mà không bị lệch định dạng dữ liệu.

---

## 1. Kiến trúc & Cổng chạy (Localhost)

| Thành phần | Base URL | Vai trò |
| :--- | :--- | :--- |
| **Portal** | `http://localhost:5000` | Giao diện web nhập mã SV, gọi 2 API và tổng hợp kết quả |
| **Academic API** | `http://localhost:5001` | Cung cấp thông tin hồ sơ sinh viên |
| **Finance API** | `http://localhost:5002` | Cung cấp thông tin học phí sinh viên |

---

## 2. Danh sách Endpoint

### Academic API (`http://localhost:5001`)
- `GET /api/health` — Kiểm tra trạng thái service (`{"status": "ok", "service": "academic-api"}`)
- `GET /api/students` — Lấy danh sách sinh viên (hỗ trợ `?q=`, `?status=`, `?page=`, `?limit=`)
- `GET /api/students/summary` — Thống kê sinh viên theo trạng thái và GPA trung bình
- `GET /api/students/{student_id}` — Lấy thông tin chi tiết 1 sinh viên kèm học phần `enrollments`
- `POST /api/students` — Tạo mới hồ sơ sinh viên
- `PATCH /api/students/{student_id}` — Cập nhật lớp, trạng thái học tập, GPA hoặc số tín chỉ
- `POST /api/students/{student_id}/enrollments` — Đăng ký thêm học phần cho sinh viên
- `DELETE /api/students/{student_id}` — Xóa hồ sơ sinh viên (cascade enrollments)

### Finance API (`http://localhost:5002`)
- `GET /api/health` — Kiểm tra trạng thái service (`{"status": "ok", "service": "finance-api"}`)
- `GET /api/tuition/{student_id}` — Lấy thông tin học phí 1 sinh viên
- `POST /api/tuition` — Tạo tài khoản học phí cho một mã sinh viên
- `PATCH /api/tuition/{student_id}` — Cập nhật học kỳ hoặc tổng học phí (`total >= paid`)
- `DELETE /api/tuition/{student_id}` — Xóa tài khoản học phí & giao dịch liên quan
- `GET /api/tuition/summary` — Thống kê tài khoản và công nợ học phí
- `POST /api/tuition/{student_id}/payments` — Ghi nhận giao dịch đóng học phí mô phỏng (hỗ trợ `Idempotency-Key`)
- `POST /api/events/student-created` — Webhook đồng bộ tạo tài khoản học phí khi Academic tạo sinh viên mới

### Portal BFF (`http://localhost:5000`)
- `GET /api/health` — Kiểm tra trạng thái Portal BFF
- `GET /api/system/status` — Kiểm tra trạng thái UP/DOWN, độ trễ & Circuit Breaker
- `GET /api/portal/summary` — Tổng hợp thống kê Academic & Finance
- `GET /api/portal/students` — Tìm kiếm, lọc danh sách sinh viên qua Academic API
- `GET /api/portal/students/{student_id}` — Tổng hợp song song hồ sơ & học phí
- `POST /api/portal/tuition/{student_id}/payments` — Chuyển tiếp yêu cầu ghi nhận thanh toán tới Finance API (kèm `Idempotency-Key` & `X-Correlation-ID`)

> **Xác thực liên dịch vụ (`X-Service-Key`):** Khi biến môi trường `SERVICE_API_KEY` được thiết lập, các endpoint `/api/*` (trừ `/api/health` và `/docs`) của Academic API và Finance API yêu cầu header `X-Service-Key`.

---

## 3. Quy tắc kiểm tra đầu vào (Validation)

- Tham số `{student_id}` bắt buộc khớp biểu thức chính quy: **`^SV\d{3}$`**
  - **Hợp lệ:** `SV001`, `SV002`, `SV003`, `SV999`
  - **Không hợp lệ (trả về HTTP `400`):** `sv001`, `SV01`, `SV0001`, `ABC`, `123`

---

## 4. Cấu trúc JSON & Kiểu dữ liệu

### 4.1. Academic API — `GET /api/students/{student_id}` (HTTP `200 OK`)

| Trường | Kiểu | Bắt buộc | Mô tả |
| :--- | :--- | :--- | :--- |
| `student_id` | `string` | Có | Mã sinh viên (`SVxxx`) |
| `full_name` | `string` | Có | Họ và tên sinh viên |
| `dob` | `string` | Có | Ngày sinh (`YYYY-MM-DD`) |
| `class_name` | `string` | Có | Lớp hành chính |
| `major` | `string` | Có | Ngành học |
| `email` | `string` | Có | Email sinh viên |
| `academic_status` | `string` | Có | Trạng thái học tập (`Đang học`, `Bảo lưu`, ...) |

```json
{
  "student_id": "SV001",
  "full_name": "Nguyễn Văn An",
  "dob": "2004-05-12",
  "class_name": "CNTT-K18A",
  "major": "Công nghệ thông tin",
  "email": "an.nv@edu.vn",
  "academic_status": "Đang học"
}
```

### 4.2. Finance API — `GET /api/tuition/{student_id}` (HTTP `200 OK`)

| Trường | Kiểu | Bắt buộc | Mô tả |
| :--- | :--- | :--- | :--- |
| `student_id` | `string` | Có | Mã sinh viên (`SVxxx`) |
| `semester` | `string` | Có | Học kỳ (vd: `"HK1-2026-2027"`) |
| `total` | `integer` | Có | Tổng học phí (VND, `>= 0`) |
| `paid` | `integer` | Có | Đã đóng (VND, `0 <= paid <= total`) |
| `remaining` | `integer` | Có | Còn nợ (`total - paid`) |
| `status` | `string` | Có | `"PAID"` \| `"PARTIAL"` \| `"UNPAID"` |

```json
{
  "student_id": "SV001",
  "semester": "HK1-2026-2027",
  "total": 12000000,
  "paid": 12000000,
  "remaining": 0,
  "status": "PAID"
}
```

### 4.3. Finance API — `POST /api/tuition/{student_id}/payments` (HTTP `201 Created`)

Request body:

| Trường | Kiểu | Bắt buộc | Mô tả |
| :--- | :--- | :--- | :--- |
| `amount` | `integer` | Có | Số tiền thanh toán VND (`> 0`, không vượt số tiền còn nợ) |
| `method` | `string` | Có | Phương thức thanh toán, không được để trống |
| `note` | `string` | Không | Ghi chú giao dịch; mặc định là chuỗi rỗng |

Portal nhận cùng body và chuyển tiếp tới Finance API, kèm header `X-Correlation-ID`. Khi thành công, cả hai API trả về bản ghi học phí cập nhật theo cấu trúc ở mục 4.2, bao gồm lịch sử `transactions`.

Các lỗi nghiệp vụ gồm `400 INVALID_PAYMENT_BODY`, `400 OVERPAYMENT_NOT_ALLOWED`, `400 INVALID_STUDENT_ID` và `404 TUITION_NOT_FOUND`.

---

### 4.4. Finance API — `POST /api/tuition` (HTTP `201 Created`)

Gửi JSON với `student_id` theo định dạng `SVxxx`, `semester` là chuỗi có nội dung và `total` là số nguyên không âm tính bằng VND.

```json
{
  "student_id": "SV005",
  "semester": "HK1-2026-2027",
  "total": 12000000
}
```

Mỗi mã sinh viên có một tài khoản Finance. Phản hồi `201` có cùng cấu trúc với GET chi tiết, kèm `transactions: []`, `paid: 0` và `remaining` bằng `total`. Trạng thái ban đầu là `UNPAID` khi `total > 0`, hoặc `PAID` khi `total = 0`.

- `400 INVALID_TUITION_ACCOUNT_BODY` khi JSON hoặc giá trị trường sai.
- `409 TUITION_ACCOUNT_ALREADY_EXISTS` khi mã đã có tài khoản. Tài khoản cũ giữ nguyên.

### 4.5. Finance API — `GET /api/tuition/summary` (HTTP `200 OK`)

Ví dụ trên dữ liệu mẫu ban đầu:

```json
{
  "total_students": 4,
  "paid_count": 2,
  "partial_count": 1,
  "unpaid_count": 1,
  "total_due": 45000000,
  "total_paid": 28000000,
  "total_remaining": 17000000
}
```

`total_students` đếm tài khoản trong Finance. Ba trường `*_count` đếm tài khoản theo trạng thái. `total_due`, `total_paid` và `total_remaining` lần lượt là tổng tiền phải thu, đã thu và còn nợ tính bằng VND. Khi chưa có tài khoản, các trường đều bằng 0.

---

### 4.6. Academic API — Các endpoint mở rộng (`POST`, `PATCH`, `summary`, `enrollments`)

- **`GET /api/students/summary` (`200 OK`):** Trả về `{ total_students, active_count, reserved_count, graduated_count, average_gpa }`.
- **`POST /api/students` (`201 Created`):** Tạo mới hồ sơ sinh viên; trả `400 INVALID_STUDENT_PAYLOAD` / `INVALID_JSON_BODY` nếu sai dữ liệu, `409 STUDENT_ALREADY_EXISTS` nếu trùng mã.
- **`PATCH /api/students/{student_id}` (`200 OK`):** Cập nhật `class_name`, `academic_status`, `gpa`, `credits_completed`; trả `400` hoặc `404 STUDENT_NOT_FOUND`.
- **`POST /api/students/{student_id}/enrollments` (`201 Created`):** Nhận `{ course_code, course_name, credits, grade? }`, trả về hồ sơ sinh viên kèm danh sách `enrollments` mới; trả `409 ENROLLMENT_ALREADY_EXISTS` nếu sinh viên đã đăng ký mã học phần này.

## 5. Cấu trúc JSON Lỗi (Dùng chung cho cả 2 API)

```json
{
  "error": "MÃ_LỖI",
  "message": "Mô tả lỗi rõ ràng"
}
```

| Tình huống | HTTP Status | `error` | Ví dụ `message` |
| :--- | :--- | :--- | :--- |
| Sai định dạng mã SV | `400 Bad Request` | `INVALID_STUDENT_ID` | `"Mã sinh viên phải đúng định dạng SVxxx (ví dụ: SV001)."` |
| Không có dữ liệu | `404 Not Found` | `STUDENT_NOT_FOUND` / `TUITION_NOT_FOUND` | `"Không tìm thấy thông tin cho mã SV999."` |
| Lỗi hệ thống | `500 Internal Server Error` | `INTERNAL_ERROR` | `"Lỗi hệ thống nội bộ."` |

---

## 6. Bộ dữ liệu demo dùng chung

| Mã SV | Academic API (`:5001`) | Finance API (`:5002`) | Kịch bản demo |
| :--- | :--- | :--- | :--- |
| `SV001` | Có hồ sơ (`Đang học`) | `total: 12000000, paid: 12000000, remaining: 0, status: "PAID"` | Thành công — Đã đóng đủ |
| `SV002` | Có hồ sơ (`Đang học`) | `total: 12000000, paid: 5000000, remaining: 7000000, status: "PARTIAL"` | Thành công — Còn nợ |
| `SV003` | Có hồ sơ (`Bảo lưu`) | `total: 10000000, paid: 0, remaining: 10000000, status: "UNPAID"` | Thành công — Chưa đóng |
| `SV004` | Chưa có (hoặc thêm sau nếu muốn ghép đủ) | `total: 11000000, paid: 11000000, remaining: 0, status: "PAID"` | Test lệch dữ liệu (Academic 404, Finance 200) |
| `SV999` | Không có | Không có | Test lỗi `404 Not Found` |
| `ABC` | Không hợp lệ | Không hợp lệ | Test lỗi `400 Bad Request` |
