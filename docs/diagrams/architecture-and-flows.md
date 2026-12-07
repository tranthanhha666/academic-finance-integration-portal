# Bộ Sơ Đồ Kiến Trúc & Luồng Yêu Cầu — Chủ đề 04

Tài liệu tập hợp các sơ đồ kỹ thuật mô tả kiến trúc tích hợp **Microservices + Portal BFF + Database-per-Service** và các luồng xử lý thực tế trong hệ thống.

---

## 1. Sơ đồ Kiến trúc Tổng thể (System Architecture)

```mermaid
flowchart LR
    User["Người dùng / Trình duyệt"] -->|HTTP :5000| SPA["React + Vite SPA"]
    SPA -->|REST /api/portal/*| BFF["Portal BFF Aggregator :5000"]

    subgraph Resilience["Cơ chế chịu lỗi, Bảo mật & Truy vết tại Portal BFF"]
        direction TB
        VAL["Zod Validate ^SV\d{3}$"]
        CID["X-Correlation-ID & X-Service-Key + Idempotency-Key"]
        RES["Timeout 2.5s + Retry 1x (GET) + Circuit Breaker 3 lỗi / 15s"]
    end

    BFF --- Resilience
    BFF -->|GET/POST + Headers| Acad["Academic API :5001<br/>Fastify + Zod + Swagger"]
    BFF -->|GET/POST + Headers| Fin["Finance API :5002<br/>Fastify + Zod + Swagger"]
    Acad -.->|Webhook student.created| Fin

    Acad -->|SQLite độc lập| DB1[("academic.db<br/>students, enrollments")]
    Fin -->|SQLite độc lập| DB2[("finance.db<br/>tuition_accounts, payment_transactions, idempotency_keys")]
```

---

## 2. Sơ đồ Luồng Yêu Cầu Thành Công (Happy Path — `SV001`)

```mermaid
sequenceDiagram
    actor User as Người dùng
    participant SPA as Portal React (:5000)
    participant BFF as Portal BFF (:5000)
    participant Acad as Academic API (:5001)
    participant Fin as Finance API (:5002)

    User->>SPA: Nhập SV001 & bấm Tra cứu
    SPA->>BFF: GET /api/portal/students/SV001
    BFF->>BFF: Validate regex ^SV\d{3}$ & tạo X-Correlation-ID
    par Gọi song song (Promise.all + Timeout 2.5s + Retry + Circuit Breaker)
        BFF->>Acad: GET /api/students/SV001 (X-Correlation-ID)
        Acad->>Acad: Truy vấn academic.db (students + enrollments)
        Acad-->>BFF: 200 OK (JSON hồ sơ + học phần)
    and
        BFF->>Fin: GET /api/tuition/SV001 (X-Correlation-ID)
        Fin->>Fin: Truy vấn finance.db (tuition_accounts + transactions)
        Fin-->>BFF: 200 OK (JSON công nợ PAID + lịch sử)
    end
    BFF-->>SPA: 200 OK (JSON tổng hợp + latency_ms + circuit_state + correlation_id)
    SPA-->>User: Hiển thị đầy đủ thẻ Học vụ & thẻ Tài chính
```

---

## 3. Sơ đồ Luồng Lệch Dữ Liệu & Kiểm Tra Đầu Vào (`ABC` và `SV004`)

```mermaid
sequenceDiagram
    actor User as Người dùng
    participant BFF as Portal BFF (:5000)
    participant Acad as Academic API (:5001)
    participant Fin as Finance API (:5002)

    rect rgb(255, 240, 240)
        Note over User,BFF: Trường hợp A — Sai định dạng mã SV (ABC)
        User->>BFF: GET /api/portal/students/ABC
        BFF->>BFF: Zod safeParse thất bại (^SV\d{3}$)
        BFF-->>User: 400 Bad Request (INVALID_STUDENT_ID) — Chặn ngay tại cổng
    end

    rect rgb(240, 248, 255)
        Note over User,Fin: Trường hợp B — Lệch dữ liệu giữa 2 DB (SV004)
        User->>BFF: GET /api/portal/students/SV004
        par Gọi song song
            BFF->>Acad: GET /api/students/SV004
            Acad-->>BFF: 404 Not Found (STUDENT_NOT_FOUND)
        and
            BFF->>Fin: GET /api/tuition/SV004
            Fin-->>BFF: 200 OK (PAID — 11.000.000 VND)
        end
        BFF-->>User: 200 OK (academic.ok=false [404], finance.ok=true [200])
    end
```

---

## 4. Sơ đồ Xử Lý Lỗi Khi Finance API Ngừng Hoạt Động (Partial Degradation & Circuit Breaker)

```mermaid
sequenceDiagram
    participant BFF as Portal BFF (:5000)
    participant CB as Circuit Breaker (Finance)
    participant Acad as Academic API (:5001)
    participant Fin as Finance API (:5002 - DOWN)

    BFF->>Acad: GET /api/students/SV001
    Acad-->>BFF: 200 OK (Hồ sơ sinh viên)

    BFF->>CB: canExecute()
    alt Trạng thái CLOSED (lỗi < 3 lần)
        CB-->>BFF: Cho phép gọi
        BFF->>Fin: GET /api/tuition/SV001 (Timeout 2.5s, Retry 1 lần sau 200ms)
        Fin--xBFF: ECONNREFUSED / TimeoutError
        BFF->>CB: recordFailure() (đủ 3 lỗi liên tiếp → chuyển OPEN)
        BFF-->>BFF: Tổng hợp Partial Response (Academic 200 + Finance 503 SERVICE_UNAVAILABLE)
    else Trạng thái OPEN (trong 15 giây)
        CB-->>BFF: Từ chối tức thì (CircuitOpenError)
        BFF-->>BFF: Tổng hợp Partial Response (Academic 200 + Finance 503 CIRCUIT_OPEN, latency_ms=0)
    else Hết 15 giây → Trạng thái HALF_OPEN
        CB-->>BFF: Cho phép 1 request thăm dò
        BFF->>Fin: GET /api/tuition/SV001 (sau khi bật lại Finance API)
        Fin-->>BFF: 200 OK
        BFF->>CB: recordSuccess() → Chuyển về CLOSED
        BFF-->>BFF: Trả đầy đủ dữ liệu Academic + Finance
    end
```

---

## 5. Vòng Đời Trạng Thái Circuit Breaker

```mermaid
stateDiagram-v2
    [*] --> CLOSED
    CLOSED --> OPEN : 3 lỗi liên tiếp (5xx / Timeout / ECONNREFUSED)
    OPEN --> HALF_OPEN : Sau 15.000ms (resetTimeoutMs)
    HALF_OPEN --> CLOSED : Request thăm dò thành công (recordSuccess)
    HALF_OPEN --> OPEN : Request thăm dò thất bại (recordFailure)
```