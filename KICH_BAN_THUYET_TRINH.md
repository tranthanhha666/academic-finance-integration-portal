# KỊCH BẢN THUYẾT TRÌNH BÀI TẬP LỚN
**Môn học:** Nhập môn Tích hợp Hệ thống (`RIPT1305-20261-03`)  
**Chủ đề 04:** Tích hợp ứng dụng thông qua REST API và cổng thông tin Portal  
**Nhóm thực hiện:** Nhóm 18 — PTIT (Hà Nội – 2026)  
**Thời lượng dự kiến:** 7–8 phút (trình bày Slide + Demo trực tiếp)

---

## 1. Phân công trình bày theo 4 thành viên

| Phần | Thời lượng | Người trình bày | Nội dung phụ trách |
| :--- | :---: | :--- | :--- |
| **Phần 1** | ~1.5 phút | **Trần Hải Đăng** *(Nhóm trưởng)* | Slide 1–4: Giới thiệu đề tài, bài toán, cơ sở lý thuyết & kiến trúc tổng thể (`@btl/shared`, Academic API) |
| **Phần 2** | ~1.5 phút | **Trần Văn Hùng** | Slide 5–6: Thiết kế CSDL độc lập, hợp đồng JSON, nhóm 22 endpoints, bảo mật `X-Service-Key` & `Idempotency-Key` |
| **Phần 3** | ~2.0 phút | **Trịnh Duy Tuyên** | Slide 7–8 + Demo Web: Luồng song song, cơ chế chịu lỗi tại BFF & Demo giao diện Portal (`enrollments`, `/summary`, đóng học phí `SV002`, `SV004`) |
| **Phần 4** | ~2.0 phút | **Võ Kim Tuấn Anh** | Slide 9–11 + Demo lỗi: Demo tắt Finance API (`503` → `CB: OPEN` → `CLOSED`), kiểm thử `38/38 PASS`, Postman & Tổng kết |

---

## 2. Lời thoại chi tiết từng Slide

### Slide 1 — Trang bìa *(Trần Hải Đăng)*
> *"Em xin chào thầy và các bạn. Em là Trần Hải Đăng, đại diện Nhóm 18 lớp RIPT1305-20261-03. Hôm nay nhóm em xin trình bày Bài tập lớn Chủ đề 04: **Tích hợp ứng dụng thông qua REST API và cổng thông tin Portal** dưới sự hướng dẫn của thầy Nguyễn Huy Trung. Nhóm em gồm 4 thành viên: Trần Hải Đăng, Trần Văn Hùng, Trịnh Duy Tuyên và Võ Kim Tuấn Anh."*

### Slide 2 — Đặt vấn đề & Mục tiêu đề tài *(Trần Hải Đăng)*
> *"Trong môi trường đại học, dữ liệu sinh viên thường nằm phân tán ở hai hệ thống độc lập: Quản lý Đào tạo lưu hồ sơ và điểm, còn Tài chính lưu công nợ và giao dịch. Nếu kết nối trực tiếp vào cơ sở dữ liệu của nhau (Shared DB) sẽ tạo ra phụ thuộc chặt và dễ vi phạm quy tắc nghiệp vụ.*
> *Vì vậy, nhóm xây dựng 2 dịch vụ độc lập là **Academic API (`:5001`)** và **Finance API (`:5002`)** dùng SQLite riêng, kết nối thông qua **Portal BFF + React SPA (`:5000`)**. Đến phiên bản hiện tại, hệ thống có **22 endpoint**, hỗ trợ **Docker Compose** và đạt **38/38 bài kiểm thử tự động**."*

### Slide 3 — Cơ sở lý thuyết & So sánh 3 phương thức tích hợp *(Trần Hải Đăng)*
> *"Về mặt lý thuyết, nhóm áp dụng chuẩn **REST/JSON** phi trạng thái qua HTTP. Trong đó `GET` có tính lũy đẳng nên BFF được phép tự động thử lại nếu gặp lỗi tạm thời; còn `POST` thanh toán tuyệt đối không tự động retry để tránh tạo giao dịch trùng, thay vào đó dùng `Idempotency-Key`.*
> *Trên bảng so sánh 3 cách tích hợp: nhóm **tránh dùng** cách truy cập CSDL trực tiếp, sử dụng **REST API** làm giao tiếp giữa BFF với Academic/Finance, và dùng **tổng hợp tại Portal** để hiển thị 2 thẻ thông tin trên cùng một màn hình."*

### Slide 4 — Kiến trúc tổng thể & Công nghệ *(Trần Hải Đăng)*
> *"Đây là sơ đồ kiến trúc tổng thể. Trình duyệt chạy React SPA (được tách thành 6 component độc lập) gửi yêu cầu qua **Portal BFF (`:5000`)**. BFF gọi song song xuống Academic API (`:5001`) và Finance API (`:5002`).*
> *Cả 3 dịch vụ đều viết bằng TypeScript/Fastify trên Node.js 24, dùng chung một gói nội bộ **`@btl/shared`** chứa logic truy vết `X-Correlation-ID`, xác thực `X-Service-Key` và chuẩn hóa lỗi `DomainError`. Ngoài ra, hệ thống đã đóng gói sẵn Docker Compose và có Swagger UI tại `/docs` trên cả 3 cổng."*

---

### Slide 5 — CSDL độc lập, Hợp đồng JSON & Dữ liệu mẫu *(Trần Văn Hùng)*
> *"Tiếp theo em là Trần Văn Hùng xin trình bày phần dữ liệu và API. Tuân thủ nguyên tắc Database-per-Service, `academic.db` quản lý 2 bảng `students` và `enrollments`, còn `finance.db` quản lý `tuition_accounts`, `payment_transactions` và bảng `idempotency_keys`.*
> *Đầu vào mã sinh viên bắt buộc khớp biểu thức `^SV\d{3}$`. Về bộ dữ liệu mẫu: `SV001` đã đóng đủ (`PAID`), `SV002` đóng một phần còn nợ 7 triệu (`PARTIAL`), `SV003` chưa đóng (`UNPAID`), riêng **`SV004`** cố tình có bên Finance nhưng thiếu bên Academic để kiểm thử tình huống lệch dữ liệu."*

### Slide 6 — Hệ thống 22 Endpoints, Bảo mật & Đồng bộ sự kiện *(Trần Văn Hùng)*
> *"Hệ thống chia thành 3 nhóm API rõ ràng với tổng cộng 22 endpoint:*
> *- **Academic (`:5001` — 8 endpoint):** Đủ CRUD hồ sơ sinh viên, đăng ký học phần, thống kê, và khi tạo sinh viên mới có thể phát webhook `student.created` sang Finance.*
> *- **Finance (`:5002` — 8 endpoint):** Quản lý công nợ, đóng học phí trong transaction SQLite chặn đóng vượt nợ, kiểm tra `Idempotency-Key` chống ghi trùng, và nhận webhook đồng bộ tài khoản.*
> *- **Portal BFF (`:5000` — 6 endpoint):** Cung cấp endpoint tra cứu tổng hợp, thống kê toàn trường và chuyển tiếp thanh toán.*
> *Khi bật biến môi trường `SERVICE_API_KEY`, mọi request nội bộ thiếu hoặc sai header `X-Service-Key` sẽ bị từ chối ngay bằng mã **HTTP 401**."*

---

### Slide 7 — Luồng xử lý song song & Cơ chế chịu lỗi *(Trịnh Duy Tuyên)*
> *"Em là Trịnh Duy Tuyên xin trình bày phần BFF và Demo giao diện Portal. Khi người dùng tra cứu `SV001`, Portal BFF sinh mã `X-Correlation-ID`, kiểm tra định dạng rồi dùng `Promise.all` gọi song song sang cả hai API.*
> *Để bảo vệ hệ thống, BFF trang bị 4 cơ chế chịu lỗi: **Timeout 2.500 ms**, **Retry 1 lần chỉ cho GET**, **Circuit Breaker** (ngắt mạch sau 3 lỗi liên tiếp trong 15 giây với độ trễ 0ms) và **Graceful Degradation** để 1 API lỗi không làm mất dữ liệu của API còn lại."*

### Slide 8 — Minh chứng Portal & Demo trực tiếp phần Nghiệp vụ *(Trịnh Duy Tuyên)*
> *(Vừa trình chiếu Slide 8, vừa mở trình duyệt tại `http://localhost:5000` để thao tác live nếu demo trực tiếp)*
> *"Trên giao diện Portal:*
> *1. Em tra cứu **`SV001`**: Health Bar phía trên hiển thị cả 2 API đều xanh (`CB: CLOSED`). Thẻ Academic hiển thị đầy đủ hồ sơ kèm danh sách học phần **`enrollments`**; thẻ Finance hiển thị `PAID` và lịch sử giao dịch.*
> *2. Em bấm **Xem thống kê (`/summary`)** để thấy số liệu tổng hợp toàn trường từ 2 API.*
> *3. Em tra cứu **`SV002`** đang ở trạng thái `PARTIAL` (nợ 7 triệu), nhập 7.000.000đ qua VietQR và bấm ghi nhận thanh toán — giao dịch gửi kèm `Idempotency-Key` chuyển trạng thái sang **`PAID`** và số dư về 0đ.*
> *4. Em tra cứu **`SV004`** (ca lệch dữ liệu): thẻ Academic báo `404 STUDENT_NOT_FOUND` trong khi thẻ Finance vẫn hiển thị `PAID` bình thường. Mở **JSON Inspector** phía dưới có thể thấy rõ `correlation_id` khớp hoàn toàn với log JSON ở 3 terminal."*

---

### Slide 9 — Minh chứng chịu lỗi & Demo tắt Finance API *(Võ Kim Tuấn Anh)*
> *(Vừa trình chiếu Slide 9, vừa thao tác trên terminal `finance-api` nếu demo trực tiếp)*
> *"Em là Võ Kim Tuấn Anh xin trình bày phần kiểm thử chịu lỗi và kết quả toàn hệ thống. Em giả lập sự cố bằng cách bấm `Ctrl + C` tắt hẳn `finance-api` ở cổng `5002`:*
> *- **Lần tra cứu đầu:** Thẻ Academic của `SV001` vẫn hiển thị bình thường (`HTTP 200`), thẻ Finance báo **`503 SERVICE_UNAVAILABLE`** — Portal không bị treo hay trắng trang.*
> *- **Sau 3 lần tra cứu lỗi liên tiếp:** Thanh Health Bar chuyển **`finance-api DOWN · CB: OPEN`** (màu đỏ). Lần gọi tiếp theo bị ngắt tức thì với `latency_ms = 0ms` và mã `CIRCUIT_OPEN`.*
> *- **Phục hồi:** Sau khi bật lại `finance-api` và chờ hết 15 giây, mạch tự chuyển `HALF_OPEN` thăm dò thành công rồi đóng về **`CLOSED`**, dữ liệu hiển thị lại đầy đủ."*

### Slide 10 — Kiểm thử tự động (`38/38 PASS`) & Postman *(Võ Kim Tuấn Anh)*
> *"Về kiểm thử: ngoài bộ ảnh minh chứng Postman cho các ca `200 OK`, `404 Not Found` (`SV999`), `400 Bad Request` (`ABC` / đóng vượt công nợ) và `409 Conflict`, nhóm đã viết đầy đủ bộ kiểm thử tự động chạy bằng một lệnh `npm test` tại thư mục gốc.*
> *Kết quả chạy thực tế đạt **38/38 test case PASS (100%)**: gồm **14/14** test ở `academic-api`, **16/16** test ở `finance-api` (bao gồm `Idempotency-Key` và webhook) và **8/8** test ở `portal` (bao gồm `CircuitBreaker`, `Retry`, `Partial Response` và Swagger `/docs`)."*

### Slide 11 — Tổng kết & Hướng phát triển *(Võ Kim Tuấn Anh)*
> *"Tổng kết lại, nhóm đã hoàn thành đầy đủ mục tiêu Chủ đề 04 với kiến trúc tách biệt dữ liệu, 22 endpoint chuẩn REST, bảo mật `X-Service-Key`, chống ghi trùng `Idempotency-Key`, chịu lỗi tại Portal BFF và đóng gói Docker Compose.*
> *Trong tương lai, hệ thống có thể nâng cấp thêm Message Broker (RabbitMQ + Outbox Pattern) để đồng bộ tin cậy hơn, bổ sung đăng nhập OAuth2/JWT cho người dùng cuối và kết nối cổng thanh toán VietQR/MoMo thực tế.*
> *Bài thuyết trình của Nhóm 18 đến đây là kết thúc. Em xin cảm ơn thầy và các bạn đã lắng nghe, nhóm em rất mong nhận được câu hỏi và góp ý từ thầy và các bạn ạ."*

---

## 3. Chuẩn bị nhanh trước giờ Demo & Bộ câu hỏi Q&A

### Checklist 30 giây trước khi trình bày
- Mở 3 terminal chạy `npm run start:academic`, `npm run start:finance`, `npm run start:portal` (hoặc chạy `docker compose up --build`).
- Mở sẵn trình duyệt: `http://localhost:5000` (Portal), `http://localhost:5000/docs`, `http://localhost:5001/docs`, `http://localhost:5002/docs`.
- Mở sẵn Postman để đối chiếu nếu giảng viên yêu cầu xem request/response thô.

### Trả lời nhanh các câu hỏi phản biện thường gặp
1. **Tại sao phải có lớp Portal BFF (`:5000`) mà không gọi thẳng `:5001` và `:5002` từ React?**  
   → BFF gom 2 lời gọi song song (`Promise.all`), giữ khóa `X-Service-Key` ở phía server (không lộ ra trình duyệt), tập trung xử lý Timeout/Retry/Circuit Breaker và gắn đồng bộ `X-Correlation-ID`.
2. **Làm sao chống thanh toán trùng khi người dùng bấm đúp hoặc rớt mạng?**  
   → BFF tắt tự động retry với `POST` thanh toán, đồng thời Frontend + BFF gửi kèm header `Idempotency-Key`. Finance API lưu khóa và `payload_hash` trong bảng `idempotency_keys` (cùng SQLite transaction `BEGIN IMMEDIATE`) để trả lại kết quả cũ thay vì trừ tiền lần 2.
3. **Nếu Academic tạo sinh viên mới mà muốn Finance tự có tài khoản học phí thì làm thế nào?**  
   → Khi cấu hình `FINANCE_WEBHOOK_URL`, `POST /api/students` sẽ phát sự kiện `student.created` sang `POST /api/events/student-created` của Finance API để tự khởi tạo tài khoản học phí tương ứng.
4. **Tại sao tách `@btl/shared` thành workspace riêng?**  
   → Để dùng chung `studentIdSchema`, `DomainError`, `registerTracing`, `registerServiceAuth` và `extractIdempotencyKey` giữa cả 3 dịch vụ, đảm bảo hợp đồng lỗi và header đồng nhất tuyệt đối.
