# BTL Nhập môn Tích hợp Hệ thống — Chủ đề 4

Hệ thống tích hợp theo kiến trúc **TypeScript Microservices + BFF Aggregator + React SPA** gồm:
- **Academic API (`:5001`)**: Fastify + TypeScript + Zod + SQLite (`academic.db`) + OpenAPI/Swagger.
- **Finance API (`:5002`)**: Fastify + TypeScript + Zod + SQLite (`finance.db`) + OpenAPI/Swagger.
- **Portal (`:5000`)**: BFF (Backend-for-Frontend) + React/Vite SPA với **Timeout**, **Retry with Exponential Backoff**, **Circuit Breaker (`CLOSED`/`OPEN`/`HALF_OPEN`)**, **Graceful Degradation** và **Distributed Tracing (`X-Correlation-ID`)**.

---

## 1. Cấu trúc thư mục

```text
BTL_NMTHHT/
├── API_CONTRACT.md              # Hợp đồng API & dữ liệu mẫu dùng chung
├── README.md                    # Hướng dẫn cài đặt, chạy hệ thống & phân công nhóm
├── package.json                 # Monorepo workspaces
├── academic-api/                # Microservice Học vụ (cổng 5001, SQLite riêng)
├── finance-api/                 # Microservice Tài chính (cổng 5002, SQLite riêng)
└── portal/                      # BFF Aggregator + Resilience + React SPA (cổng 5000)
    ├── src/                     # BFF: Circuit Breaker, Retry, Service Client, Aggregator
    └── web/                     # React + TypeScript + Vite SPA
```

---

## 2. Phân công công việc cho nhóm 4 người

| Thành viên | Vai trò / Phần phụ trách | Công việc cụ thể |
| :--- | :--- | :--- |
| **Trần Hải Đăng** *(Nhóm trưởng)* | Kiến trúc hệ thống & **Academic API** (`:5001`) | Chốt `API_CONTRACT.md`, phát triển & kiểm thử `academic-api/` (SQLite `academic.db`, `Route → Service → Repository`, Swagger `/docs`, Tracing), hỗ trợ ghép nối và review toàn hệ thống. |
| **Trần Hùng** | **Finance API** (`:5002`) | Phát triển `finance-api/` (Database-per-Service `finance.db`, bảng `tuition_accounts` & `payment_transactions`, tính `remaining`/`status`, xử lý lỗi `400`/`404`, bổ sung dữ liệu demo `SV004` hoặc endpoint thêm giao dịch nếu cần). |
| **Trịnh Duy Tuyên** | **Portal BFF & React SPA** (`:5000`) | Phát triển `portal/src/` (Resilience: Timeout, Retry, Circuit Breaker, Aggregator, `X-Correlation-ID`) và giao diện `portal/web/` (Health Bar, thẻ Academic & Finance, JSON Inspector). |
| **Tuấn Anh** | **Kiểm thử Postman + Sơ đồ + Báo cáo & Demo** | Tạo Postman Collection & chụp minh chứng (`200`, `404`, `400` cho `:5001` và `:5002`), vẽ sơ đồ luồng yêu cầu (Sequence Diagram), kiểm thử kịch bản tắt 1 API (Graceful Degradation & Circuit Breaker), hoàn thiện báo cáo & kịch bản demo. |

---

## 3. Hướng dẫn cài đặt và chạy lại

### Bước 1: Cài đặt thư viện & build toàn bộ workspace
```powershell
npm install
npm run build
```

### Bước 2: Chạy 3 service trên 3 cửa sổ Terminal khác nhau

**Terminal 1 — Academic API (cổng 5001):**
```powershell
npm run start:academic
```

**Terminal 2 — Finance API (cổng 5002):**
```powershell
npm run start:finance
```

**Terminal 3 — Portal BFF + SPA (cổng 5000):**
```powershell
npm run start:portal
```

*(Hoặc dùng `npm run dev:academic`, `npm run dev:finance`, `npm run dev:portal` khi đang phát triển.)*

### Bước 3: Truy cập kiểm tra
- **Portal Web:** http://localhost:5000
- **Academic Swagger UI:** http://localhost:5001/docs
- **Finance Swagger UI:** http://localhost:5002/docs

### Chạy và kiểm thử riêng Finance API

Từ thư mục gốc, dùng Node.js 24 và npm:

```powershell
npm ci --workspace=finance-api
npm run build --workspace=finance-api
npm test --workspace=finance-api
npm run start:finance
```

Kiểm tra `GET http://127.0.0.1:5002/api/health`. Lệnh trên dùng SQLite của Finance theo cấu hình mặc định.

Để chạy thử tính năng đóng học phí trong một cửa sổ PowerShell riêng, dùng cổng riêng và SQLite trong bộ nhớ:

```powershell
$env:HOST = '127.0.0.1'
$env:PORT = '5012'
$env:FINANCE_DB_PATH = ':memory:'
npm run start:finance
```

Trên dữ liệu thử mới, `GET http://127.0.0.1:5012/api/tuition/SV002` trả `PARTIAL` và còn nợ 7.000.000 đồng. Gửi `POST /api/tuition/SV002/payments` trên cùng cổng với `Content-Type: application/json`:

```json
{
  "amount": 7000000,
  "method": "Chuyển khoản ngân hàng",
  "note": "Thanh toán nốt học phí"
}
```

POST trả `201 Created`. Gọi lại GET để kiểm tra `PAID`, `remaining: 0` và giao dịch mới. Gửi thêm một khoản dương sẽ trả `400 OVERPAYMENT_NOT_ALLOWED`. Khởi động lại tiến trình thử nghiệm để quay về bộ dữ liệu mẫu.
