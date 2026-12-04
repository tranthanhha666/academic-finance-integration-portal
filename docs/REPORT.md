# BÁO CÁO BÀI TẬP LỚN
## Môn: Nhập Môn Tích Hợp Hệ Thống
### Chủ đề 04: Tích Hợp Ứng Dụng Thông Qua REST API Và Cổng Thông Tin Portal

---

## Thông Tin Nhóm Thực Hiện (Nhóm 4)

| STT | Thành viên | Vai trò / Nhánh Git | Nhiệm vụ chính |
| :---: | :--- | :--- | :--- |
| 1 | **Trần Hải Đăng** *(Nhóm trưởng)* | `feat/academic` | Thiết kế kiến trúc tổng thể, chốt `API_CONTRACT.md`, xây dựng & kiểm thử **Academic API (`:5001`)** |
| 2 | **Trần Hùng** | `feat/finance` | Xây dựng & kiểm thử **Finance API (`:5002`)**, thiết kế CSDL `finance.db` và nghiệp vụ thanh toán |
| 3 | **Trịnh Duy Tuyên** | `feat/portal` | Xây dựng **Portal BFF (`:5000`)** (Resilience: Timeout, Retry, Circuit Breaker, Tracing) và **React SPA** |
| 4 | **Tuấn Anh** | `docs/qa-report` | Xây dựng Postman Collection kiểm thử tự động, kiểm thử kịch bản chịu lỗi, vẽ sơ đồ hệ thống & hoàn thiện báo cáo/demo |

---

## Chương 1. Cơ Sở Lý Thuyết

### 1.1. Tích hợp giao diện ứng dụng (Application Interface Integration) & REST API
- **Application Interface Integration** là phương pháp kết nối các hệ thống phần mềm độc lập thông qua giao diện lập trình ứng dụng (API) do từng hệ thống cung cấp, thay vì chia sẻ trực tiếp cơ sở dữ liệu nội bộ.
- **REST (Representational State Transfer)** là kiểu kiến trúc phổ biến để thiết kế Web API dựa trên giao thức HTTP với các nguyên tắc cốt lõi:
  - **Client–Server:** Tách biệt giao diện người dùng (Portal) và dịch vụ lưu trữ/xử lý dữ liệu (Academic API, Finance API).
  - **Stateless (Phi trạng thái):** Mỗi request từ client chứa đủ thông tin cần thiết để server xử lý mà không phụ thuộc phiên lưu trên server.
  - **Resource-based Endpoint:** Mỗi tài nguyên được định danh duy nhất qua URI (ví dụ: `/api/students/SV001`, `/api/tuition/SV001`).
- **JSON (JavaScript Object Notation):** Định dạng trao đổi dữ liệu dạng văn bản nhẹ, có cấu trúc cặp `key–value`, dễ phân tích trên cả Backend lẫn Frontend.

### 1.2. HTTP Methods, Request/Response và Mã Trạng Thái HTTP
- **Cấu trúc Request / Response:**
  - **HTTP Request** gồm: Method + URL (Endpoint + Query/Path Params), Headers (như `Content-Type: application/json`, `X-Correlation-ID`), và Body (với `POST`/`PATCH`).
  - **HTTP Response** gồm: Status Code, Response Headers (như `X-Correlation-ID`), và JSON Body chứa dữ liệu hoặc thông tin lỗi chuẩn hóa `{ "error", "message" }`.
- **Các HTTP Methods sử dụng trong hệ thống:**
  - `GET`: Truy vấn dữ liệu (an toàn, không làm thay đổi trạng thái hệ thống).
  - `POST`: Tạo mới tài nguyên hoặc thực hiện giao dịch nghiệp vụ (tạo sinh viên, đăng ký học phần, ghi nhận thanh toán học phí).
  - `PATCH`: Cập nhật một phần thuộc tính của tài nguyên (cập nhật lớp, GPA, trạng thái học tập).
- **Mã trạng thái HTTP (HTTP Status Codes):**
  - **`2xx` (Thành công):** `200 OK` (truy vấn/cập nhật thành công), `201 Created` (tạo mới thành công).
  - **`4xx` (Lỗi phía Client / Nghiệp vụ):** `400 Bad Request` (sai định dạng `^SV\d{3}$`, payload không hợp lệ, đóng vượt công nợ), `404 Not Found` (không tìm thấy sinh viên/học phí), `409 Conflict` (trùng mã sinh viên, trùng học phần hoặc trùng tài khoản học phí).
  - **`5xx` (Lỗi phía Server / Hạ tầng):** `500 Internal Server Error`, `503 Service Unavailable` (dịch vụ tắt hoặc Circuit Breaker mở), `504 Gateway Timeout` (quá thời gian chờ `2.5s`).

### 1.3. Phân Biệt 3 Phương Pháp Tích Hợp Hệ Thống

| Tiêu chí | Truy cập trực tiếp CSDL (Data-level) | Tích hợp qua REST API (Application Interface) | Tích hợp hiển thị tại Portal (UI / Presentation) |
| :--- | :--- | :--- | :--- |
| **Cơ chế hoạt động** | Ứng dụng A kết nối thẳng vào bảng dữ liệu của ứng dụng B để `SELECT`/`UPDATE`. | Các dịch vụ giao tiếp qua HTTP Endpoint và hợp đồng JSON, ẩn hoàn toàn cấu trúc CSDL bên trong. | Một cổng thông tin duy nhất gom dữ liệu từ nhiều dịch vụ (qua BFF/API) để trình bày trên cùng một giao diện. |
| **Mức độ phụ thuộc (Coupling)** | Rất chặt (Tight coupling): đổi tên bảng/cột gây lỗi dây chuyền. | Lỏng lẻo (Loose coupling): đổi CSDL nội bộ không ảnh hưởng đối tác nếu giữ nguyên API Contract. | Phụ thuộc vào các API nền tảng nhưng tách biệt logic nghiệp vụ khỏi tầng hiển thị. |
| **Kiểm soát nghiệp vụ & Bảo mật** | Kém; dễ bỏ qua ràng buộc nghiệp vụ (ví dụ: đóng vượt số tiền nợ). | Cao; mọi quy tắc validate (Zod) và nghiệp vụ được thực thi tập trung tại tầng Service. | Tập trung vào trải nghiệm người dùng (UX), hiển thị lỗi cục bộ và tổng hợp thông tin đa nguồn. |
| **Áp dụng trong bài toán** | **Không dùng** (Portal tuyệt đối không chạm vào `academic.db` hay `finance.db`). | Dùng để kết nối giữa **Portal BFF** với **Academic API** và **Finance API**. | Dùng tại **React SPA (`:5000`)** để hiển thị hồ sơ học vụ và công nợ học phí trên cùng màn hình. |

---

## Chương 2. Phân Tích Bài Toán & Thiết Kế Kiến Trúc

### 2.1. Kiến trúc tổng thể & Nguyên tắc Database-per-Service
Hệ thống được thiết kế theo mô hình **Microservices kết hợp Backend-for-Frontend (BFF)** gồm 3 tiến trình độc lập:
1. **Academic API (`http://localhost:5001`):** Xây dựng bằng Node.js 24, Fastify, TypeScript, Zod và SQLite (`academic.db` gồm 2 bảng `students`, `enrollments`), tích hợp tài liệu Swagger UI tại `/docs`.
2. **Finance API (`http://localhost:5002`):** Xây dựng bằng Fastify, TypeScript, Zod và SQLite độc lập (`finance.db` gồm 2 bảng `tuition_accounts`, `payment_transactions`), tích hợp Swagger UI tại `/docs`.
3. **Portal BFF & React SPA (`http://localhost:5000`):**
   - Tầng **BFF** nhận yêu cầu từ trình duyệt, kiểm tra định dạng đầu vào (`^SV\d{3}$`), gắn mã truy vết phân tán **`X-Correlation-ID`**, sau đó gọi song song Academic API và Finance API qua `Promise.all`.
   - Tầng **Resilience** tích hợp sẵn **Timeout (`2500ms`)**, **Retry có độ trễ (`1` lần sau `200ms`)** và **Circuit Breaker** độc lập cho từng dịch vụ (ngưỡng **3 lỗi liên tiếp** → mở mạch `OPEN` trong **15 giây** → tự thăm dò `HALF_OPEN` → phục hồi `CLOSED`).

*(Sơ đồ kiến trúc và sơ đồ luồng chi tiết xem tại `docs/diagrams/architecture-and-flows.md`.)*

### 2.2. Danh sách API Endpoints

Hệ thống cung cấp **15 endpoint** rõ ràng (vượt mức tối thiểu 3 endpoint của đề bài):

| Dịch vụ | Method & Endpoint | Chức năng | Mã HTTP chính |
| :--- | :--- | :--- | :--- |
| **Academic (`:5001`)** | `GET /api/health` | Kiểm tra sức khỏe service & SQLite | `200` |
| **Academic (`:5001`)** | `GET /api/students` | Danh sách sinh viên (tìm kiếm `?q=`, lọc `?status=`, phân trang) | `200` |
| **Academic (`:5001`)** | `GET /api/students/summary` | Thống kê số lượng SV theo trạng thái và GPA trung bình | `200` |
| **Academic (`:5001`)** | `GET /api/students/:id` | Chi tiết hồ sơ sinh viên kèm danh sách học phần `enrollments` | `200`, `400`, `404` |
| **Academic (`:5001`)** | `POST /api/students` | Tạo mới hồ sơ sinh viên | `201`, `400`, `409` |
| **Academic (`:5001`)** | `PATCH /api/students/:id` | Cập nhật lớp, trạng thái học tập, GPA, tín chỉ | `200`, `400`, `404` |
| **Academic (`:5001`)** | `POST /api/students/:id/enrollments` | Đăng ký học phần mới cho sinh viên | `201`, `400`, `404`, `409` |
| **Finance (`:5002`)** | `GET /api/health` | Kiểm tra sức khỏe service & SQLite | `200` |
| **Finance (`:5002`)** | `GET /api/tuition/summary` | Thống kê công nợ và phân loại `PAID`/`PARTIAL`/`UNPAID` | `200` |
| **Finance (`:5002`)** | `GET /api/tuition/:id` | Tra cứu học phí và lịch sử giao dịch của sinh viên | `200`, `400`, `404` |
| **Finance (`:5002`)** | `POST /api/tuition` | Khởi tạo tài khoản học phí cho sinh viên | `201`, `400`, `409` |
| **Finance (`:5002`)** | `POST /api/tuition/:id/payments` | Ghi nhận giao dịch đóng học phí, tự động tính `remaining` & `status` | `201`, `400`, `404` |
| **Portal (`:5000`)** | `GET /api/system/status` | Kiểm tra trạng thái `UP/DOWN`, độ trễ & Circuit Breaker của 2 API | `200` |
| **Portal (`:5000`)** | `GET /api/portal/students/:id` | Tổng hợp song song dữ liệu Học vụ + Tài chính | `200`, `400` |
| **Portal (`:5000`)** | `POST /api/portal/tuition/:id/payments` | Chuyển tiếp yêu cầu đóng học phí sang Finance API kèm `X-Correlation-ID` | `201`, `400`, `404`, `503` |

### 2.3. Quy tắc kiểm tra đầu vào & Bộ dữ liệu mẫu
- **Validation:** Mã sinh viên bắt buộc khớp `^SV\d{3}$` (kiểm tra tại cả Portal BFF lẫn hai API độc lập bằng Zod).
- **Dữ liệu mẫu chuẩn hóa:**
  - `SV001` (Nguyễn Văn An — `Đang học` — `PAID` 12.000.000/12.000.000 VND)
  - `SV002` (Trần Thị Bình — `Đang học` — `PARTIAL` đã đóng 5.000.000/12.000.000 VND, còn nợ 7.000.000 VND)
  - `SV003` (Lê Hoàng Cường — `Bảo lưu` — `UNPAID` 0/10.000.000 VND)
  - `SV004` (Không có trong `academic.db`, có trong `finance.db` với `PAID` 11.000.000 VND — dùng kiểm thử kịch bản lệch dữ liệu)

---

## Chương 3. Kết Quả Kiểm Thử & Minh Chứng

### 3.1. Kiểm thử tự động bằng Postman Collection
Bộ kiểm thử `docs/postman/BTL_TichHopHeThong_Nhom4.postman_collection.json` gồm **5 thư mục (32 request)** có tích hợp script `pm.test` xác thực tự động mã HTTP, cấu trúc JSON và header `X-Correlation-ID`:
- **30/30 request (Folders 01–04)** đạt PASS khi chạy Collection Runner ở trạng thái bình thường, bao phủ đầy đủ các trường hợp:
  - Thành công (`200 OK`, `201 Created`).
  - Không tìm thấy dữ liệu (`404 STUDENT_NOT_FOUND`, `404 TUITION_NOT_FOUND`).
  - Dữ liệu đầu vào không hợp lệ (`400 INVALID_STUDENT_ID`, `400 INVALID_STUDENT_PAYLOAD`, `400 INVALID_PAYMENT_BODY`, `400 OVERPAYMENT_NOT_ALLOWED`).
  - Xung đột dữ liệu (`409 STUDENT_ALREADY_EXISTS`, `409 TUITION_ACCOUNT_ALREADY_EXISTS`).
  - Luồng End-to-End 6 bước tạo mới sinh viên → cập nhật → đăng ký học phần → tạo công nợ → tất toán qua BFF → tra cứu tổng hợp.

![Kết quả Postman Collection Runner](./screenshots/01-postman-runner-pass.png)
![Minh chứng HTTP 200](./screenshots/02-postman-200-sv001.png)
![Minh chứng HTTP 404](./screenshots/03-postman-404-sv999.png)
![Minh chứng HTTP 400](./screenshots/04-postman-400-invalid.png)

### 3.2. Kiểm thử chịu lỗi trên Portal (Graceful Degradation & Circuit Breaker)
1. **Lệch dữ liệu (`SV004`):** Portal hiển thị thông báo `404 STUDENT_NOT_FOUND` tại khung Academic nhưng vẫn hiển thị đầy đủ dữ liệu `PAID` tại khung Finance.
   ![Minh chứng lệch dữ liệu SV004](./screenshots/05-portal-sv004-mismatch.png)
2. **Tắt Finance API (`:5002`):** Portal không treo hay trắng trang; khung Academic vẫn hiển thị hồ sơ `SV001`, khung Finance hiển thị cảnh báo `503 SERVICE_UNAVAILABLE`.
   ![Minh chứng Finance API ngừng hoạt động](./screenshots/06-portal-finance-down-503.png)
3. **Kích hoạt Circuit Breaker (`OPEN`):** Sau 3 lần gọi lỗi liên tiếp, mạch chuyển sang `OPEN` (màu đỏ trên Health Bar), mọi yêu cầu trong 15 giây tiếp theo trả về `CIRCUIT_OPEN` ngay lập tức (`latency_ms: 0`).
   ![Minh chứng Circuit Breaker OPEN](./screenshots/07-portal-circuit-open.png)
4. **Phục hồi (`HALF_OPEN` → `CLOSED`):** Sau khi bật lại `finance-api` và chờ 15 giây, request tiếp theo thành công và tự động đóng mạch về `CLOSED`.
   ![Minh chứng phục hồi Circuit Breaker](./screenshots/08-portal-circuit-recovered.png)

---

## Chương 4. Kết Luận & Hướng Phát Triển

Hệ thống đã hoàn thành đầy đủ các yêu cầu của **Chủ đề 04**, chứng minh rõ ưu điểm của tích hợp ứng dụng qua **REST API + Portal BFF** so với truy cập trực tiếp cơ sở dữ liệu: tách biệt hoàn toàn hai CSDL (`academic.db`, `finance.db`), chuẩn hóa hợp đồng JSON, kiểm tra đầu vào chặt chẽ, truy vết xuyên suốt bằng `X-Correlation-ID` và duy trì khả năng phục vụ cục bộ ngay cả khi một dịch vụ gặp sự cố.

Trong tương lai, hệ thống có thể mở rộng thêm cơ chế xác thực/phân quyền bằng JWT (OAuth2), lưu đệm (Cache-Aside bằng Redis) cho dữ liệu học vụ ít thay đổi và đồng bộ bất đồng bộ giữa Academic–Finance thông qua Message Broker (RabbitMQ/Kafka).