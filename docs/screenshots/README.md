# Thư Mục Ảnh Minh Chứng Kiểm Thử (Screenshots)

Lưu các ảnh chụp màn hình đúng tên file dưới đây để liên kết với `docs/REPORT.md`:

| STT | Tên file ảnh | Nội dung |
| :---: | :--- | :--- |
| 1 | `02-postman-200-sv001.png` | Postman gọi `GET /api/students/SV001` trả `200 OK` |
| 2 | `03-postman-404-sv999.png` | Postman gọi `GET /api/students/SV999` trả `404 Not Found` |
| 3 | `04-postman-400-invalid.png` | Postman gọi `GET /api/students/ABC` trả `400 Bad Request` (`INVALID_STUDENT_ID`) |
| 4 | `05-portal-sv004-mismatch.png` | Portal tra cứu `SV004`: thẻ Academic báo `404 STUDENT_NOT_FOUND`, thẻ Finance vẫn hiển thị `PAID` |
| 5 | `06-portal-finance-down-503.png` | Sau khi tắt `finance-api`: Portal tra cứu `SV001` — Academic vẫn hiện, Finance báo `503 SERVICE_UNAVAILABLE` |
| 6 | `07-portal-circuit-open.png` | Sau 3 lần gọi lỗi liên tiếp: thanh Health Bar báo `CB: OPEN` (đỏ), khung Finance báo `CIRCUIT_OPEN` với `latency_ms: 0` |
| 7 | `08-portal-circuit-recovered.png` | Bật lại `finance-api`, đợi 15 giây và tra cứu lại `SV001`: `CB: CLOSED`, dữ liệu hiển thị đầy đủ |