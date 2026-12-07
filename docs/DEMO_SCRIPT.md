# Kịch Bản Demo (6 Phút) & Bộ Câu Hỏi Bảo Vệ (Q&A)

## 1. Phân Bổ Thời Gian Trình Bày (4 Thành Viên — 6 Phút)

| Thời lượng | Thành viên | Nội dung trình diễn trực tiếp |
| :---: | :--- | :--- |
| **0:00 – 1:30** | **Trần Hải Đăng** | Giới thiệu đề tài Chủ đề 04, sơ đồ kiến trúc tổng thể, `API_CONTRACT.md`, mở Swagger Academic (`:5001/docs`) và giải thích `academic.db` (`students` + `enrollments`). |
| **1:30 – 3:00** | **Trần Hùng** | Giới thiệu Finance API (`:5002/docs`), nguyên tắc Database-per-Service (`finance.db`), demo nghiệp vụ đóng học phí (`POST /api/tuition/SV002/payments`) và chặn đóng vượt công nợ (`400 OVERPAYMENT_NOT_ALLOWED`). |
| **3:00 – 4:30** | **Trịnh Duy Tuyên** | Demo giao diện Portal (`:5000`), tra cứu `SV001`–`SV004` (hiển thị bảng học phần `enrollments`, thống kê `/summary`, đóng học phí kèm `Idempotency-Key`), bật **JSON Inspector** chỉ rõ `X-Correlation-ID` và Swagger `/docs`. |
| **4:30 – 6:00** | **Tuấn Anh** | Chạy **Postman Collection Runner** chứng minh `200`/`404`/`400`/`409` và luồng E2E, sau đó **tắt trực tiếp terminal Finance API** để demo **Partial Degradation** và **Circuit Breaker `OPEN` → `CLOSED`**. |

---

## 2. Kịch Bản Chi Tiết Phần Của Tuấn Anh (1.5 Phút Cuối)

### Chuẩn bị trước khi lên thuyết trình (30 giây trước giờ G)
- Mở sẵn 3 terminal đang chạy `:5001`, `:5002`, `:5000` (đặt cửa sổ terminal `finance-api` ở góc dễ bấm `Ctrl + C`).
- Mở sẵn **Postman** tại cửa sổ **Collection Runner** của `BTL_TichHopHeThong_Nhom4` (nhóm 18 — đã bỏ tick Folder `05`).
- Mở sẵn trình duyệt tại `http://localhost:5000`.

### Bước 1 — Trình diễn kiểm thử tự động Postman (~30 giây)
- **Thao tác:** Bấm **Run BTL_TichHopHeThong_Nhom4**.
- **Lời dẫn:** *"Em xin trình diễn bộ kiểm thử Postman gồm 30 request tự động cho cả 3 dịch vụ. Như thầy/cô thấy, toàn bộ test case `200 OK`, `404 Not Found` với `SV999`, `400 Bad Request` với `ABC`/`SV01`, `409 Conflict` và chuỗi End-to-End 6 bước tạo mới–thanh toán–tổng hợp đều xanh 100%, đồng thời script `pm.test` xác nhận mọi phản hồi đều mang header `X-Correlation-ID` để truy vết."*

### Bước 2 — Tắt trực tiếp Finance API & Demo Partial Degradation (~30 giây)
- **Thao tác:** Chuyển sang terminal `finance-api`, bấm **`Ctrl + C`** tắt service. Quay lại Portal (`:5000`), nhập `SV001` và bấm **Tra cứu**.
- **Lời dẫn:** *"Bây giờ em giả lập sự cố mất kết nối hoàn toàn tới Finance API. Khi tra cứu `SV001`, Portal không bị treo hay trắng trang: thông tin Học vụ của Nguyễn Văn An vẫn hiển thị bình thường, còn khung Tài chính hiển thị lỗi cục bộ `503 SERVICE_UNAVAILABLE`."*

### Bước 3 — Kích hoạt Circuit Breaker `OPEN` và Phục hồi `CLOSED` (~30 giây)
- **Thao tác:** Bấm **Tra cứu** thêm 3 lần liên tiếp → chỉ vào thanh Health Bar chuyển **`CB: OPEN`** (màu đỏ) và mở JSON Inspector chỉ `CIRCUIT_OPEN` kèm `latency_ms: 0`. Sau đó gõ `npm run start:finance` ở terminal Finance API, đợi 15 giây (trong lúc đó mời giảng viên đặt câu hỏi hoặc tổng kết ngắn) rồi bấm **Tra cứu** lại để mạch tự về **`CLOSED`**.
- **Lời dẫn:** *"Khi gọi lỗi 3 lần liên tiếp, Circuit Breaker tự mở mạch sang trạng thái `OPEN`. Lần gọi tiếp theo bị ngắt tức thì với `latency_ms = 0ms`, tránh lãng phí tài nguyên chờ timeout `2.5s`. Sau khi em khởi động lại Finance API và hết 15 giây, mạch tự động chuyển `HALF_OPEN` thăm dò rồi đóng lại `CLOSED`, dữ liệu khôi phục hoàn toàn."*

---

## 3. Bộ Câu Hỏi Phản Biện & Trả Lời Chuẩn (Q&A)

| Câu hỏi giảng viên có thể hỏi | Gợi ý trả lời ngắn gọn, đúng trọng tâm |
| :--- | :--- |
| **1. Tại sao không để React gọi trực tiếp `:5001` và `:5002` mà phải qua Portal BFF (`:5000`)?** | Mô hình **BFF** giúp gom 2 lời gọi song song (`Promise.all`) tại server, tập trung xử lý **Timeout (`2.5s`), Retry, Circuit Breaker**, gắn `X-Correlation-ID` đồng bộ và che giấu kiến trúc/địa chỉ nội bộ của các microservice khỏi trình duyệt. |
| **2. Tại sao tách 2 file SQLite riêng (`academic.db`, `finance.db`) thay vì dùng chung 1 database?** | Tuân thủ nguyên tắc **Database-per-Service** trong tích hợp hệ thống: mỗi miền nghiệp vụ tự chủ dữ liệu, tránh ràng buộc chéo ở tầng bảng (tight coupling) và buộc mọi trao đổi phải đi qua REST API chuẩn hóa. |
| **3. Khi Finance API bị tắt, tại sao `GET /api/portal/students/SV001` vẫn trả HTTP `200` ở ngoài cùng?** | Vì Portal đóng vai trò Aggregator hỗ trợ **Partial Degradation**: yêu cầu tổng hợp vẫn hoàn thành một phần (Academic `200 OK`), trạng thái lỗi chi tiết của từng dịch vụ con được đóng gói rõ trong `finance.status_code: 503` và `finance.error` để UI hiển thị cảnh báo cục bộ. |
| **4. Nếu một request bị chậm (treo) chứ không tắt hẳn server thì hệ thống xử lý thế nào?** | Portal dùng `AbortSignal.timeout(2500)` nên sau 2.5 giây sẽ tự ngắt kết nối, thử lại 1 lần (với `GET`), nếu vẫn quá thời gian sẽ trả lỗi `504 GATEWAY_TIMEOUT` và tính là 1 lần lỗi cho Circuit Breaker. |
| **5. Làm sao chứng minh 3 service có gọi nhau thật và truy vết được 1 yêu cầu xuyên suốt?** | Khi tra cứu trên Portal, BFF sinh (hoặc nhận) một `X-Correlation-ID` duy nhất rồi truyền xuống cả Academic API và Finance API. Mở JSON Inspector trên Web và đối chiếu log JSON ở 3 cửa sổ terminal sẽ thấy cùng một `correlation_id` xuất hiện trên cả 3 tiến trình. |