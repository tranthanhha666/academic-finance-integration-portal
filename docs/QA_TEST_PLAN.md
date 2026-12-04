# Kế Hoạch & Kết Quả Kiểm Thử (QA Test Plan) — Nhóm 4

- **Phụ trách:** Tuấn Anh (Nhánh `docs/qa-report`)
- **Bộ sưu tập Postman:** `docs/postman/BTL_TichHopHeThong_Nhom4.postman_collection.json`
- **Môi trường kiểm thử:**
  - Portal BFF + React SPA: `http://localhost:5000`
  - Academic API: `http://localhost:5001` (Swagger: `http://localhost:5001/docs`)
  - Finance API: `http://localhost:5002` (Swagger: `http://localhost:5002/docs`)

---

## 1. Hướng Dẫn Chạy Kiểm Thử Tự Động

### 1.1. Unit & Integration Tests (Node Test Runner)
Chạy từ thư mục gốc repository:
```powershell
npm test --workspace=academic-api
npm test --workspace=finance-api
npm test --workspace=portal
```

### 1.2. Postman Collection Runner
1. Khởi động đồng thời 3 service trên 3 terminal riêng:
   - `npm run start:academic`
   - `npm run start:finance`
   - `npm run start:portal`
2. Import file `docs/postman/BTL_TichHopHeThong_Nhom4.postman_collection.json` vào Postman.
3. Mở **Run collection**, bỏ tick thư mục **`05 - Kịch bản Chịu lỗi`** và bấm **Run** để chạy toàn bộ 30 test case trong Folders 01–04.
4. Nếu cần nạp lại bộ dữ liệu mẫu ban đầu sau nhiều lần test `POST`: xóa file `academic-api/academic.db` và `finance-api/finance.db`, sau đó khởi động lại hai service.

---

## 2. Bảng Kịch Bản Kiểm Thử API (Postman Collection)

### 2.1. Academic API (`:5001`)

| Mã TC | Method & Endpoint | Đầu vào / Body | Mã HTTP kỳ vọng | Kết quả kiểm chứng (`pm.test`) |
| :--- | :--- | :--- | :---: | :--- |
| TC-A01 | `GET /api/health` | Header `X-Correlation-ID` | `200` | `status: "ok"`, `service: "academic-api"`, `database: "sqlite"` |
| TC-A02 | `GET /api/students` | Mặc định | `200` | Trả cấu trúc `{ items, total, page, limit }`, `total >= 3` |
| TC-A03 | `GET /api/students?q=An&status=Đang học&page=1&limit=5` | Query lọc | `200` | Trả bản ghi khớp `SV001`, trạng thái `Đang học` |
| TC-A04 | `GET /api/students/summary` | — | `200` | Có đủ 5 trường thống kê & `average_gpa` |
| TC-A05 | `GET /api/students/SV001` | Mã hợp lệ tồn tại | `200` | Trả đủ hồ sơ `Nguyễn Văn An` kèm mảng `enrollments` |
| TC-A06 | `GET /api/students/SV999` | Mã hợp lệ không tồn tại | `404` | `error: "STUDENT_NOT_FOUND"` |
| TC-A07 | `GET /api/students/ABC` | Sai regex `^SV\d{3}$` \vert{} `400` \vert{} `error: "INVALID_STUDENT_ID"` \vert{} \vert{} TC-A08 \vert{} `POST /api/students` \vert{} Trùng `student_id: "SV001"` \vert{} `409` \vert{} `error: "STUDENT_ALREADY_EXISTS"` \vert{} \vert{} TC-A09 \vert{} `POST /api/students` \vert{} Email sai, `gpa: 5.0` \vert{} `400` \vert{} `error: "INVALID_STUDENT_PAYLOAD"` \vert{}  ### 2.2. Finance API (`:5002`)  \vert{} Mã TC \vert{} Method & Endpoint \vert{} Đầu vào / Body \vert{} Mã HTTP kỳ vọng \vert{} Kết quả kiểm chứng (`pm.test`) \vert{} \vert{} :--- \vert{} :--- \vert{} :--- \vert{} :---: \vert{} :--- \vert{} \vert{} TC-F01 \vert{} `GET /api/health` \vert{} Header `X-Correlation-ID` \vert{} `200` \vert{} `status: "ok"`, `service: "finance-api"`, `database: "sqlite"` \vert{} \vert{} TC-F02 \vert{} `GET /api/tuition/summary` \vert{} — \vert{} `200` \vert{} `total_due === total_paid + total_remaining` \vert{} \vert{} TC-F03 \vert{} `GET /api/tuition/SV002` | Mã hợp lệ tồn tại | `200` | `total: 12000000`, `remaining === total - paid`, có `transactions` |
| TC-F04 | `GET /api/tuition/SV999` | Mã hợp lệ không tồn tại | `404` | `error: "TUITION_NOT_FOUND"` |
| TC-F05 | `GET /api/tuition/SV01` | Sai regex `^SV\d{3}$` | `400` | `error: "INVALID_STUDENT_ID"` |
| TC-F06 | `POST /api/tuition` | Trùng `student_id: "SV001"` | `409` | `error: "TUITION_ACCOUNT_ALREADY_EXISTS"` |
| TC-F07 | `POST /api/tuition/SV001/payments` | Đóng thêm cho SV đã `PAID` | `400` | `error: "OVERPAYMENT_NOT_ALLOWED"` |
| TC-F08 | `POST /api/tuition/SV002/payments` | `amount: -500000, method: ""` | `400` | `error: "INVALID_PAYMENT_BODY"` |
| TC-F09 | `POST /api/tuition/SV002/payments` | `amount: 500000`, `VietQR` | `201` | Ghi nhận giao dịch mới, cập nhật `paid` và `remaining` |

### 2.3. Portal BFF (`:5000`) & Luồng End-to-End

| Mã TC | Method & Endpoint | Kịch bản kiểm thử | Mã HTTP kỳ vọng | Kết quả kiểm chứng (`pm.test`) |
| :--- | :--- | :--- | :---: | :--- |
| TC-P01 | `GET /api/system/status` | Kiểm tra sức khỏe toàn hệ thống | `200` | Cả `academic-api` và `finance-api` đều `up: true`, `CLOSED` |
| TC-P02 | `GET /api/portal/students/SV001` | Tổng hợp thành công 2 chiều | `200` | `academic.ok: true`, `finance.ok: true`, khớp `X-Correlation-ID` |
| TC-P03 | `GET /api/portal/students/SV004` | Lệch dữ liệu giữa 2 DB | `200` | `academic.status_code: 404`, `finance.status_code: 200` (`PAID`) |
| TC-P04 | `GET /api/portal/students/SV999` | Không tồn tại ở cả 2 DB | `200` | Cả 2 mục con báo `ok: false`, `status_code: 404` |
| TC-P05 | `GET /api/portal/students/ABC` | Chặn đầu vào sai tại BFF | `400` | `error: "INVALID_STUDENT_ID"`, kèm `correlation_id` |
| TC-P06 | `POST /api/portal/tuition/SV001/payments` | Chuyển tiếp lỗi vượt nợ | `400` | `error: "OVERPAYMENT_NOT_ALLOWED"`, kèm `correlation_id` |
| TC-E2E | Folder 04 (B1 → B6) | Tạo SV ngẫu nhiên `{{e2eStudentId}}` → PATCH → Đăng ký môn → Tạo học phí → Tất toán qua BFF → Tra cứu tổng hợp | `201` / `200` | Dữ liệu xuyên suốt 3 service khớp hoàn toàn, trạng thái cuối `PAID` |

---

## 3. Kiểm Thử Kịch Bản Lỗi & Chịu Lỗi (Fault Tolerance)

### Tình huống 1 — Lệch dữ liệu giữa hai dịch vụ (`SV004`)
- **Thao tác:** Đảm bảo 3 service đang chạy, tra cứu `SV004` trên Portal (`http://localhost:5000`).
- **Kết quả mong đợi:** Giao diện không bị sập; thẻ **Academic** báo lỗi cục bộ `404 STUDENT_NOT_FOUND`, trong khi thẻ **Finance** vẫn hiển thị đầy đủ công nợ đã tất toán (`PAID`, `11.000.000 VND`).
- **Minh chứng:** ![SV004 Data Mismatch](./screenshots/05-portal-sv004-mismatch.png)

### Tình huống 2 — Một API ngừng hoạt động (`Partial Degradation`)
- **Thao tác:** Bấm `Ctrl + C` tại terminal `finance-api` (`:5002`). Trên Portal, tra cứu `SV001`.
- **Kết quả mong đợi:** Portal thực hiện gọi song song; sau khi thử kết nối và retry thất bại, thẻ **Academic** vẫn hiển thị bình thường (`200 OK`), còn thẻ **Finance** hiển thị cảnh báo `503 SERVICE_UNAVAILABLE`.
- **Minh chứng:** ![Finance Down 503](./screenshots/06-portal-finance-down-503.png)

### Tình huống 3 — Kích hoạt Circuit Breaker `OPEN` (Fail-Fast)
- **Thao tác:** Khi `finance-api` vẫn đang tắt, bấm tra cứu `SV001` thêm **3 lần liên tiếp** (hoặc gửi lặp lại request trong Folder `05 - Kịch bản Chịu lỗi` của Postman).
- **Kết quả mong đợi:** Sau 3 lỗi liên tiếp (`failureThreshold = 3`), Circuit Breaker chuyển sang trạng thái **`OPEN`** (hiển thị màu đỏ trên Health Bar). Lần gọi tiếp theo bị chặn tức thì với mã lỗi `CIRCUIT_OPEN` và **`latency_ms: 0`** thay vì chờ timeout `2500ms`.
- **Minh chứng:** ![Circuit Breaker OPEN](./screenshots/07-portal-circuit-open.png)

### Tình huống 4 — Tự động phục hồi (`HALF_OPEN` → `CLOSED`)
- **Thao tác:** Khởi động lại `finance-api` (`npm run start:finance`), chờ hết chu kỳ mở mạch **15 giây** (`resetTimeoutMs = 15000`), sau đó tra cứu lại `SV001`.
- **Kết quả mong đợi:** Mạch tự chuyển sang `HALF_OPEN` để cho phép 1 request thăm dò. Khi Finance API trả về `200 OK`, mạch tự động đóng lại **`CLOSED`** và giao diện hiển thị đầy đủ cả hồ sơ lẫn học phí.
- **Minh chứng:** ![Circuit Breaker Recovered](./screenshots/08-portal-circuit-recovered.png)