# Hướng dẫn triển khai & phát triển chi tiết — Nhóm 4 thành viên

> **Lưu ý quan trọng:** Code hiện tại trong repo mới chỉ là **bộ khung khởi tạo (Scaffold + MVP)** do **Trần Hải Đăng** dựng sẵn để cả nhóm có nền tảng đồng bộ và chạy thông luồng. Mỗi thành viên cần đọc kỹ phần của mình bên dưới để **bổ sung nghiệp vụ, viết test, nâng cấp giao diện và hoàn thiện tài liệu kiểm thử**.

---

## Mục lục
1. [Trạng thái bộ khung hiện tại](#1-trạng-thái-bộ-khung-hiện-tại)
2. [Quy trình làm việc nhóm & Chuẩn kỹ thuật](#2-quy-trình-làm-việc-nhóm--chuẩn-kỹ-thuật)
3. [Phần việc 1: Trần Hải Đăng — Nhóm trưởng & Academic API (`:5001`)](#3-phần-việc-1-trần-hải-đăng--nhóm-trưởng--academic-api-5001)
4. [Phần việc 2: Trần Hùng — Finance API (`:5002`)](#4-phần-việc-2-trần-hùng--finance-api-5002)
5. [Phần việc 3: Trịnh Duy Tuyên — Portal BFF & React SPA (`:5000`)](#5-phần-việc-3-trịnh-duy-tuyên--portal-bff--react-spa-5000)
6. [Phần việc 4: Tuấn Anh — Kiểm thử Postman, Sơ đồ & Báo cáo Demo](#6-phần-việc-4-tuấn-anh--kiểm-thử-postman-sơ-đồ--báo-cáo-demo)
7. [Bộ câu hỏi bảo vệ đồ án (Q&A)](#7-bộ-câu-hỏi-bảo-vệ-đồ-án-qa)

---

## 1. Trạng thái bộ khung hiện tại

| Thành phần | Đã có sẵn trong khung | Phần còn thiếu (Thành viên phải làm tiếp) |
| :--- | :--- | :--- |
| **Academic API** (`:5001`) | `GET /api/health`, `/api/students`, `/api/students/:id`, SQLite 1 bảng `students` (`SV001`–`SV003`), Swagger, Tracing. | Thêm API tạo/cập nhật SV (`POST`/`PATCH`), tìm kiếm/phân trang, mở rộng bảng học phần/điểm, viết Unit Test. |
| **Finance API** (`:5002`) | `GET /api/health`, `/api/tuition/:id`, SQLite 2 bảng (`tuition_accounts`, `payment_transactions`) cho `SV001`–`SV004`. | Thêm API đóng học phí (`POST /payments`), API tạo tài khoản học phí, API thống kê công nợ, viết Unit Test. |
| **Portal BFF & UI** (`:5000`) | Tra cứu 1 SV, Timeout `2.5s`, Retry `1` lần, Circuit Breaker cơ bản, Health Bar, JSON Inspector. | Tách component React, thêm màn hình danh sách SV, modal đóng học phí, Cache-Aside cho Academic, nút reset Circuit Breaker, viết Unit Test. |
| **QA & Báo cáo** | Có `API_CONTRACT.md` và `README.md`. | Chưa có Postman Collection, ảnh minh chứng `200`/`404`/`400`, kết quả test tắt API, sơ đồ kiến trúc & báo cáo nộp bài. |

---

## 2. Quy trình làm việc nhóm & Chuẩn kỹ thuật

### 2.1. Cài đặt lần đầu trên máy cá nhân
```powershell
npm install
npm install --prefix portal/web
npm run build
```

### 2.2. Quy tắc Git & Phối hợp
- **Chia nhánh rõ ràng:**
  - `feat/academic` (Trần Hải Đăng)
  - `feat/finance` (Trần Hùng)
  - `feat/portal` (Trịnh Duy Tuyên)
  - `docs/qa-report` (Tuấn Anh)
- **Nguyên tắc Database-per-Service:** `academic-api` chỉ đọc/ghi `academic.db`, `finance-api` chỉ đọc/ghi `finance.db`. **Tuyệt đối không** để `portal` kết nối trực tiếp vào file `.db` nào.
- **Nguyên tắc Hợp đồng API:** Mọi thay đổi về URL, HTTP Status hoặc tên trường JSON bắt buộc phải cập nhật vào [API_CONTRACT.md](./API_CONTRACT.md) và báo cho cả nhóm trước khi merge.

### 2.3. Biến môi trường & Xử lý lỗi hay gặp trên Windows
- **Các biến môi trường hỗ trợ sẵn:**
  - `academic-api`: `PORT` (mặc định `5001`), `ACADEMIC_DB_PATH`
  - `finance-api`: `PORT` (mặc định `5002`), `FINANCE_DB_PATH`
  - `portal`: `PORT` (mặc định `5000`), `ACADEMIC_API_URL` (`http://localhost:5001`), `FINANCE_API_URL` (`http://localhost:5002`)
- **Lỗi `EADDRINUSE` (Trùng cổng):** Tắt tiến trình Node cũ bằng PowerShell:
  ```powershell
  Get-NetTCPConnection -LocalPort 5001 | Select-Object OwningProcess
  Stop-Process -Id <PID> -Force
  ```
- **Sửa dữ liệu mẫu (`seedData`) nhưng DB không đổi:** Xóa file `academic.db` hoặc `finance.db` rồi khởi động lại server để hệ thống tạo lại DB mới.

---

## 3. Phần việc 1: Trần Hải Đăng — Nhóm trưởng & Academic API (`:5001`)

### 3.1. Các file cần làm việc
- `academic-api/src/db/database.ts`
- `academic-api/src/repositories/student.repository.ts`
- `academic-api/src/services/student.service.ts`
- `academic-api/src/routes/student.routes.ts`

### 3.2. Các phần phải bổ sung chi tiết

1. **Mở rộng cơ sở dữ liệu (`academic.db`):**
   - Khung hiện tại chỉ có 1 bảng `students`. Hãy thêm bảng **`enrollments`** (học phần đăng ký trong kỳ) để dữ liệu học vụ có chiều sâu hơn:
     - Cột gợi ý: `id`, `student_id` (FK → `students.student_id`), `course_code`, `course_name`, `credits`, `grade`.
   - Khi gọi `GET /api/students/:id`, giữ nguyên toàn bộ các trường trong `API_CONTRACT.md` và trả kèm mảng `enrollments` (tương tự cách `finance-api` trả kèm `transactions`).

2. **Bổ sung API Tìm kiếm, Phân trang & Tạo/Cập nhật sinh viên:**
   - `GET /api/students?q=...&status=...&page=1&limit=10`: Hỗ trợ tìm theo tên/mã SV (`LIKE %q%`), lọc theo `academic_status` (`Đang học` / `Bảo lưu`), trả về `{ items, total, page, limit }`.
   - `POST /api/students`: Tạo sinh viên mới, dùng **Zod** validate đầy đủ (`student_id` khớp `^SV\d{3}$`, `email` đúng định dạng, `gpa` từ `0.0` đến `4.0`). Nếu trùng mã SV trả về `409 Conflict` (`STUDENT_ALREADY_EXISTS`).
   - `PATCH /api/students/:id`: Cập nhật `academic_status` hoặc `class_name`.

3. **Viết Unit Test tự động (`academic-api/tests/student.service.test.ts`):**
   - Dùng `node:test` và `node:assert/strict` (có sẵn trong Node 24) test với `:memory:` SQLite:
     - Lấy thành công `SV001`
     - Trả `404` với `SV999`
     - Trả `400` với `ABC`
     - Tạo mới `SV005` thành công và báo `409` nếu tạo trùng `SV001`.
   - Thêm script `"test": "tsx --test tests/*.test.ts"` vào `academic-api/package.json`.

4. **Vai trò Nhóm trưởng:**
   - Phối hợp với Hùng về kịch bản `SV004` (thống nhất lúc demo sẽ để `SV004` thiếu bên Academic để test lệch dữ liệu, hay bổ sung `SV004` vào `students`).
   - Review Pull Request của Hùng, Tuyên, Tuấn Anh và chạy kiểm thử tích hợp toàn hệ thống.

---

## 4. Phần việc 2: Trần Hùng — Finance API (`:5002`)

### 4.1. Các file cần làm việc
- `finance-api/src/db/database.ts`
- `finance-api/src/repositories/tuition.repository.ts`
- `finance-api/src/services/tuition.service.ts`
- `finance-api/src/routes/tuition.routes.ts`

### 4.2. Các phần phải bổ sung chi tiết

1. **Xây dựng chức năng Đóng học phí thực tế (`POST /api/tuition/:id/payments`):**
   - Đây là phần quan trọng nhất để biến Finance API từ "chỉ đọc dữ liệu tĩnh" thành **hệ thống có giao dịch thật**:
   - Validate body bằng **Zod**:
     - `amount`: số nguyên dương (`> 0`)
     - `method`: chuỗi không rỗng (vd: `"Chuyển khoản VietQR"`, `"Ví MoMo"`, `"Tiền mặt"`)
     - `note`: mô tả giao dịch
   - Nghiệp vụ trong `TuitionService`:
     - Kiểm tra `student_id` đúng `^SV\d{3}$` (sai → `400`).
     - Kiểm tra sinh viên có tài khoản học phí chưa (không có → `404`).
     - Kiểm tra `amount <= remaining` (nếu đóng vượt số tiền còn nợ → trả `400` với mã lỗi `OVERPAYMENT_NOT_ALLOWED`).
     - Chèn bản ghi mới vào `payment_transactions` (dùng transaction SQLite), sau đó truy vấn lại bản ghi học phí mới nhất và trả về HTTP `201 Created`.

2. **Bổ sung API Khởi tạo tài khoản học phí & Thống kê:**
   - `POST /api/tuition`: Tạo mới `tuition_accounts` cho sinh viên mới (ví dụ khi Academic tạo `SV005`).
   - `GET /api/tuition/summary`: Thống kê toàn trường cho Dashboard: tổng số sinh viên, số lượng `PAID` / `PARTIAL` / `UNPAID`, tổng tiền phải thu, tổng đã thu, tổng còn nợ.

3. **Làm giàu dữ liệu & Kiểm tra ràng buộc:**
   - Giữ nguyên chuẩn JSON `API_CONTRACT.md` (`student_id`, `semester`, `total`, `paid`, `remaining`, `status`) trên `GET /api/tuition/:id`.
   - Bổ sung thêm dữ liệu mẫu cho nhiều học kỳ hoặc nhiều giao dịch hơn nếu cần minh họa.

4. **Viết Unit Test tự động (`finance-api/tests/tuition.service.test.ts`):**
   - Dùng `node:test` + `:memory:` SQLite kiểm chứng:
     - `SV001` (`PAID`), `SV002` (`PARTIAL`), `SV003` (`UNPAID`).
     - Đóng thêm `7000000` cho `SV002` → `remaining` về `0` và `status` tự đổi thành `PAID`.
     - Đóng vượt `remaining` → ném lỗi `400 OVERPAYMENT_NOT_ALLOWED`.

---

## 5. Phần việc 3: Trịnh Duy Tuyên — Portal BFF & React SPA (`:5000`)

### 5.1. Các file cần làm việc
- **BFF:** `portal/src/server.ts`, `portal/src/services/aggregator.service.ts`, `portal/src/clients/service-client.ts`, `portal/src/resilience/circuit-breaker.ts`
- **Frontend SPA:** `portal/web/src/App.tsx`, `portal/web/src/index.css` (và tách thêm thư mục `portal/web/src/components/`)

### 5.2. Các phần phải bổ sung chi tiết

1. **Mở rộng Portal BFF (`portal/src/`):**
   - **Thêm route tổng hợp danh sách:** `GET /api/portal/students` gọi sang `Academic API` (`GET /api/students`) để phục vụ bảng danh sách trên UI.
   - **Thêm route proxy đóng học phí:** `POST /api/portal/tuition/:id/payments` nhận request từ UI rồi chuyển tiếp sang `Finance API` (`POST /api/tuition/:id/payments`) kèm `X-Correlation-ID`.
   - **Thêm route thống kê:** `GET /api/portal/summary` gọi `GET /api/tuition/summary` từ Finance.
   - **Thêm route điều khiển Circuit Breaker khi demo:** `POST /api/system/circuit-reset` để reset mạch về `CLOSED` ngay lập tức (rất tiện khi demo nhiều kịch bản liên tiếp mà không phải chờ 15 giây).
   - **Thêm Cache-Aside (tùy chọn nâng cao):** Tạo `portal/src/resilience/cache.ts` (in-memory TTL 30 giây) lưu tạm dữ liệu Academic; khi trả về JSON bổ sung `from_cache: true/false` để hiển thị trên UI.

2. **Tái cấu trúc & Nâng cấp Giao diện React (`portal/web/src/`):**
   - Hiện tại toàn bộ UI đang nằm trong 1 file `App.tsx`. Hãy tách thành các component rõ ràng trong `portal/web/src/components/`:
     - `HealthBar.tsx`: Hiển thị trạng thái `UP/DOWN`, `latency_ms`, trạng thái Circuit Breaker (`CLOSED`/`OPEN`/`HALF_OPEN`) + nút Reset mạch.
     - `SearchBox.tsx`: Ô tìm kiếm + các nút test nhanh (`SV001`–`SV004`, `SV999`, `ABC`).
     - `AcademicCard.tsx`: Hiển thị hồ sơ sinh viên + bảng học phần (`enrollments` từ phần của Đăng).
     - `FinanceCard.tsx`: Hiển thị học phí, lịch sử giao dịch + nút **"Đóng học phí"** (mở form nhập số tiền & phương thức thanh toán gọi qua BFF tới phần của Hùng).
     - `StudentDirectory.tsx`: Bảng danh sách sinh viên (bấm vào 1 dòng là tự động tra cứu chi tiết).
     - `IntegrationInspector.tsx`: Tab xem `X-Correlation-ID`, độ trễ từng service và JSON thô.

3. **Quy trình build UI:**
   - Khi phát triển UI, chạy song song `npm run dev:portal` và `npm run dev --prefix portal/web` (mở `http://localhost:5173`).
   - Trước khi bàn giao hoặc demo trên cổng `5000`, bắt buộc chạy:
     ```powershell
     npm run build --prefix portal/web
     npm run build --workspace=portal
     ```

4. **Viết Unit Test cho Resilience (`portal/tests/circuit-breaker.test.ts`):**
   - Test `CircuitBreaker`: `CLOSED` → 3 lần `recordFailure()` → `OPEN` (`canExecute() === false`) → giả lập hết `resetTimeoutMs` → `HALF_OPEN` → `recordSuccess()` → `CLOSED`.

---

## 6. Phần việc 4: Tuấn Anh — Kiểm thử Postman, Sơ đồ & Báo cáo Demo

### 6.1. Xây dựng Postman Collection & Minh chứng
Tạo 1 Collection tên `BTL_TichHopHeThong_Nhom4.postman_collection.json` (lưu vào thư mục `docs/postman/`) gồm đủ 3 nhóm thư mục:
1. **Folder `01 - Academic API (:5001)`:**
   - `GET /api/health` → `200`
   - `GET /api/students` → `200`
   - `GET /api/students/SV001` → `200` (Thành công)
   - `GET /api/students/SV999` → `404` (`STUDENT_NOT_FOUND`)
   - `GET /api/students/ABC` → `400` (`INVALID_STUDENT_ID`)
2. **Folder `02 - Finance API (:5002)`:**
   - `GET /api/health` → `200`
   - `GET /api/tuition/SV002` → `200` (`PARTIAL`)
   - `GET /api/tuition/SV999` → `404` (`TUITION_NOT_FOUND`)
   - `GET /api/tuition/SV01` → `400` (`INVALID_STUDENT_ID`)
   - `POST /api/tuition/SV002/payments` → `201` (nếu Hùng đã làm xong)
3. **Folder `03 - Portal BFF (:5000)`:**
   - `GET /api/system/status` → `200`
   - `GET /api/portal/students/SV001` → `200` (cả 2 `ok: true`)
   - `GET /api/portal/students/SV004` → `200` (Academic `404`, Finance `200`)
   - `GET /api/portal/students/ABC` → `400` (`INVALID_STUDENT_ID`)

> **Mẹo ăn điểm:** Trong tab **Tests** của Postman, viết thêm script kiểm tra tự động:
> ```javascript
> pm.test("Status code is 200", () => pm.response.to.have.status(200));
> pm.test("Has correlation header", () => pm.response.to.have.header("x-correlation-id"));
> ```

### 6.2. Kịch bản kiểm thử lỗi & Chịu lỗi (Chụp ảnh đưa vào báo cáo)
1. **Tình huống 1 — Lệch dữ liệu (`SV004`):** Tra cứu `SV004` trên Portal → chụp màn hình thẻ Academic báo `404 STUDENT_NOT_FOUND`, thẻ Finance vẫn hiển thị bình thường (`PAID`).
2. **Tình huống 2 — Một API ngừng hoạt động (`Partial Degradation`):**
   - Tắt terminal `finance-api` (`Ctrl + C`).
   - Tra cứu `SV001` trên Portal → chụp màn hình Academic vẫn hiển thị, Finance báo `503 SERVICE_UNAVAILABLE`.
3. **Tình huống 3 — Kích hoạt `Circuit Breaker OPEN`:**
   - Trong lúc `finance-api` đang tắt, bấm tra cứu thêm 3 lần liên tiếp.
   - Chụp thanh Health Bar chuyển `CB: OPEN` (màu đỏ) và khung Finance báo `CIRCUIT_OPEN` với `latency_ms: 0` (ngắt tức thì không cần chờ timeout).
4. **Tình huống 4 — Phục hồi (`HALF_OPEN` → `CLOSED`):**
   - Bật lại `finance-api`, đợi 15 giây rồi tra cứu lại `SV001` → chụp lại trạng thái `CB: CLOSED` và dữ liệu hiển thị đầy đủ.

### 6.3. Bộ sơ đồ kỹ thuật cần có trong Báo cáo
1. **Sơ đồ kiến trúc tổng thể (Architecture Diagram):**
   ```mermaid
   flowchart LR
       User[Người dùng / Trình duyệt] -->|HTTP :5000| SPA[React SPA]
       SPA -->|REST /api/portal/*| BFF[Portal BFF Aggregator :5000]
       BFF -->|GET + Timeout/Retry/CB + Correlation-ID| Acad[Academic API :5001]
       BFF -->|GET/POST + Timeout/Retry/CB + Correlation-ID| Fin[Finance API :5002]
       Acad --> DB1[(academic.db)]
       Fin --> DB2[(finance.db)]
   ```

2. **Sơ đồ luồng yêu cầu thành công (Sequence Diagram):**
   ```mermaid
   sequenceDiagram
       actor User as Người dùng
       participant SPA as Portal React (:5000)
       participant BFF as Portal BFF (:5000)
       participant Acad as Academic API (:5001)
       participant Fin as Finance API (:5002)

       User->>SPA: Nhập SV001 & bấm Tra cứu
       SPA->>BFF: GET /api/portal/students/SV001
       BFF->>BFF: Validate ^SV\d{3}$ & tạo X-Correlation-ID
       par Gọi song song (Timeout 2.5s + Retry + Circuit Breaker)
           BFF->>Acad: GET /api/students/SV001 (X-Correlation-ID)
           Acad-->>BFF: 200 OK (academic.db)
       and
           BFF->>Fin: GET /api/tuition/SV001 (X-Correlation-ID)
           Fin-->>BFF: 200 OK (finance.db)
       end
       BFF-->>SPA: 200 OK (JSON tổng hợp + latency + circuit_state)
       SPA-->>User: Hiển thị hồ sơ & học phí
   ```

3. **Sơ đồ luồng xử lý lỗi khi Finance API chết (Fault Handling Sequence):**
   ```mermaid
   sequenceDiagram
       participant BFF as Portal BFF (:5000)
       participant CB as Circuit Breaker (Finance)
       participant Acad as Academic API (:5001)
       participant Fin as Finance API (:5002 - DOWN)

       BFF->>Acad: GET /api/students/SV001
       Acad-->>BFF: 200 OK
       BFF->>CB: Kiểm tra trạng thái mạch
       alt Mạch đang CLOSED
           BFF->>Fin: GET /api/tuition/SV001 (Timeout 2.5s, Retry 1)
           Fin--xBFF: ECONNREFUSED / Timeout
           BFF->>CB: recordFailure() (đủ 3 lỗi -> OPEN)
           BFF-->>BFF: Trả Partial Response (Academic OK + Finance 503)
       else Mạch đang OPEN (trong 15s)
           CB-->>BFF: Chặn gọi ngay (Fail-fast)
           BFF-->>BFF: Trả Partial Response (Academic OK + CIRCUIT_OPEN)
       end
   ```

### 6.4. Kịch bản Demo thuyết trình (Gợi ý 6 phút cho 4 người)
1. **Trần Hải Đăng (1.5 phút):** Giới thiệu bài toán, kiến trúc tổng quan, `API_CONTRACT.md` và chạy Academic API (`:5001/docs`).
2. **Trần Hùng (1.5 phút):** Giới thiệu Finance API (`:5002/docs`), Database-per-Service (`finance.db`), demo đóng học phí cho `SV002`.
3. **Trịnh Duy Tuyên (1.5 phút):** Demo Portal (`:5000`), tra cứu `SV001`–`SV004`, bật **JSON Inspector** chỉ rõ `X-Correlation-ID` và `latency_ms`.
4. **Tuấn Anh (1.5 phút):** Chạy Postman Collection (`200`/`404`/`400`), sau đó **tắt trực tiếp Finance API** để demo **Partial Degradation** và **Circuit Breaker `OPEN` → `CLOSED`**.

---

## 7. Bộ câu hỏi bảo vệ đồ án (Q&A)

| Câu hỏi thường gặp | Hướng trả lời chuẩn |
| :--- | :--- |
| **1. Tại sao không để React gọi thẳng `:5001` và `:5002` mà phải qua Portal BFF (`:5000`)?** | Mô hình **BFF** giúp gom 2 lời gọi song song tại backend, kiểm soát tập trung **Timeout, Retry, Circuit Breaker**, gắn `X-Correlation-ID` và che giấu địa chỉ nội bộ của các microservice. |
| **2. Khi Finance API chết, tại sao Portal không bị treo?** | Nhờ `AbortSignal.timeout(2500)` kết hợp **Circuit Breaker**: sau 3 lần lỗi liên tiếp, mạch chuyển sang `OPEN` và trả lỗi ngay lập tức (`fail-fast`, `0ms`) trong 15 giây thay vì chờ timeout lặp lại. |
| **3. Làm sao chứng minh 3 service có trao đổi dữ liệu thực tế và truy vết được?** | Mở **JSON Inspector** trên Portal và xem log JSON ở 3 terminal: cùng một mã `X-Correlation-ID` xuất hiện ở Portal, Academic và Finance cho mỗi lượt tra cứu. |
| **4. Tại sao tách 2 file SQLite riêng (`academic.db`, `finance.db`)?** | Tuân thủ nguyên tắc **Database-per-Service** trong tích hợp hệ thống: mỗi dịch vụ tự chủ dữ liệu của mình và chỉ giao tiếp qua REST API chuẩn hóa. |
