# Thư Mục Ảnh Minh Chứng Kiểm Thử (Screenshots)

Lưu các ảnh chụp màn hình đúng tên file dưới đây để tự động liên kết với `docs/QA_TEST_PLAN.md` và `docs/REPORT.md`:

| STT | Tên file ảnh cần lưu | Nội dung cần chụp |
| :---: | :--- | :--- |
| 1 | `01-postman-runner-pass.png` | Kết quả Postman Collection Runner chạy 30/30 request PASS (Folders 01–04) |
| 2 | `02-postman-200-sv001.png` | Postman gọi `GET /api/students/SV001` hoặc `GET /api/portal/students/SV001` trả `200 OK` kèm header `X-Correlation-ID` |
| 3 | `03-postman-404-sv999.png` | Postman gọi `GET /api/students/SV999` / `GET /api/tuition/SV999` trả `404 Not Found` |
| 4 | `04-postman-400-invalid.png` | Postman gọi `GET /api/students/ABC` / `GET /api/tuition/SV01` trả `400 Bad Request` (`INVALID_STUDENT_ID`) |
| 5 | `05-portal-sv004-mismatch.png` | Portal tra cứu `SV004`: thẻ Academic báo `404 STUDENT_NOT_FOUND`, thẻ Finance vẫn hiển thị `PAID` |
| 6 | `06-portal-finance-down-503.png` | Sau khi tắt `finance-api`: Portal tra cứu `SV001` — Academic vẫn hiện, Finance báo `503 SERVICE_UNAVAILABLE` |
| 7 | `07-portal-circuit-open.png` | Sau 3 lần gọi lỗi liên tiếp: thanh Health Bar báo `CB: OPEN` (đỏ), khung Finance báo `CIRCUIT_OPEN` với `latency_ms: 0` |
| 8 | `08-portal-circuit-recovered.png` | Bật lại `finance-api`, đợi 15 giây và tra cứu lại `SV001`: `CB: CLOSED`, dữ liệu hiển thị đầy đủ |