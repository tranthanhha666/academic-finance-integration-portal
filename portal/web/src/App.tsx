import { useEffect, useState, type FormEvent } from 'react';

interface ServiceHealth {
  service: string;
  url: string;
  up: boolean;
  latency_ms: number;
  circuit: {
    state: 'CLOSED' | 'OPEN' | 'HALF_OPEN';
    failure_count: number;
  };
}

interface Enrollment {
  id: number;
  course_code: string;
  course_name: string;
  credits: number;
  grade: number | null;
}

interface AcademicData {
  student_id: string;
  full_name: string;
  dob: string;
  class_name: string;
  major: string;
  email: string;
  academic_status: string;
  gpa: number;
  credits_completed: number;
  enrollments?: Enrollment[];
}

interface SummaryResponse {
  correlation_id: string;
  academic: ServiceCallResult<{
    total_students: number;
    active_count: number;
    reserved_count: number;
    graduated_count: number;
    average_gpa: number;
  }>;
  finance: ServiceCallResult<{
    total_students: number;
    paid_count: number;
    partial_count: number;
    unpaid_count: number;
    total_due: number;
    total_paid: number;
    total_remaining: number;
  }>;
}

interface FinanceData {
  student_id: string;
  semester: string;
  total: number;
  paid: number;
  remaining: number;
  status: 'PAID' | 'PARTIAL' | 'UNPAID';
  transactions: Array<{
    id: number;
    amount: number;
    method: string;
    paid_at: string;
    note: string;
  }>;
}

interface TuitionPayment {
  amount: number;
  method: string;
  note: string;
}

interface ServiceCallResult<T> {
  ok: boolean;
  status_code: number;
  latency_ms: number;
  circuit_state: 'CLOSED' | 'OPEN' | 'HALF_OPEN';
  data: T | null;
  error: { error: string; message: string } | null;
}

interface PortalResponse {
  correlation_id: string;
  student_id: string;
  academic: ServiceCallResult<AcademicData>;
  finance: ServiceCallResult<FinanceData>;
}

const formatVnd = (amount: number) =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount);

const isFinanceData = (value: unknown): value is FinanceData => {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  return (
    'student_id' in value &&
    typeof value.student_id === 'string' &&
    'semester' in value &&
    typeof value.semester === 'string' &&
    'total' in value &&
    typeof value.total === 'number' &&
    'paid' in value &&
    typeof value.paid === 'number' &&
    'remaining' in value &&
    typeof value.remaining === 'number' &&
    'status' in value &&
    (value.status === 'PAID' || value.status === 'PARTIAL' || value.status === 'UNPAID') &&
    'transactions' in value &&
    Array.isArray(value.transactions) &&
    value.transactions.every(
      (transaction) =>
        typeof transaction === 'object' &&
        transaction !== null &&
        'id' in transaction &&
        typeof transaction.id === 'number' &&
        'amount' in transaction &&
        typeof transaction.amount === 'number' &&
        'method' in transaction &&
        typeof transaction.method === 'string' &&
        'paid_at' in transaction &&
        typeof transaction.paid_at === 'string' &&
        'note' in transaction &&
        typeof transaction.note === 'string',
    )
  );
};

const getPaymentErrorMessage = (value: unknown): string => {
  if (typeof value !== 'object' || value === null) {
    return 'PAYMENT_FAILED: Không thể ghi nhận thanh toán.';
  }

  const error = 'error' in value && typeof value.error === 'string' ? value.error : 'PAYMENT_FAILED';
  const message =
    'message' in value && typeof value.message === 'string'
      ? value.message
      : 'Không thể ghi nhận thanh toán.';
  return `${error}: ${message}`;
};

export default function App() {
  const [studentId, setStudentId] = useState('SV001');
  const [loading, setLoading] = useState(false);
  const [paymentSubmitting, setPaymentSubmitting] = useState(false);
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('Chuyển khoản VietQR');
  const [paymentNote, setPaymentNote] = useState('');
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [paymentSuccess, setPaymentSuccess] = useState<string | null>(null);
  const [paymentIdempotencyKey, setPaymentIdempotencyKey] = useState(() => crypto.randomUUID());
  const [inputError, setInputError] = useState<string | null>(null);
  const [result, setResult] = useState<PortalResponse | null>(null);
  const [services, setServices] = useState<ServiceHealth[]>([]);
  const [summary, setSummary] = useState<SummaryResponse | null>(null);
  const [showSummary, setShowSummary] = useState(false);
  const [showRaw, setShowRaw] = useState(false);

  const fetchStatus = async () => {
    try {
      const res = await fetch('/api/system/status');
      if (res.ok) {
        const json = await res.json();
        setServices(json.services ?? []);
      }
    } catch {
      // Ignore polling error
    }
  };

  const fetchSummary = async () => {
    try {
      const res = await fetch('/api/portal/summary');
      if (res.ok) {
        const json = (await res.json()) as SummaryResponse;
        setSummary(json);
      }
    } catch {
      // Ignore summary polling error
    }
  };

  useEffect(() => {
    fetchStatus();
    fetchSummary();
    const timer = setInterval(fetchStatus, 5000);
    return () => clearInterval(timer);
  }, []);

  const runSearch = async (targetId: string) => {
    setLoading(true);
    setInputError(null);
    setPaymentError(null);
    setPaymentSuccess(null);
    setResult(null);
    try {
      const res = await fetch(`/api/portal/students/${encodeURIComponent(targetId.trim())}`);
      const json = await res.json();
      if (!res.ok) {
        setInputError(`${json.error ?? 'ERROR'}: ${json.message ?? 'Yêu cầu không hợp lệ.'}`);
      } else {
        setResult(json);
      }
    } catch {
      setInputError('Không thể kết nối tới Portal BFF (cổng 5000).');
    } finally {
      setLoading(false);
      fetchStatus();
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    runSearch(studentId);
  };

  const handlePaymentSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const finance = result?.finance.data;
    if (!finance) {
      setPaymentError('Không có thông tin học phí để ghi nhận thanh toán.');
      return;
    }

    const amount = Number(paymentAmount);
    if (!Number.isSafeInteger(amount) || amount <= 0 || amount > finance.remaining) {
      setPaymentError(`Số tiền phải là số nguyên dương và không vượt quá ${formatVnd(finance.remaining)}.`);
      setPaymentSuccess(null);
      return;
    }

    setPaymentSubmitting(true);
    setPaymentError(null);
    setPaymentSuccess(null);

    const payment: TuitionPayment = {
      amount,
      method: paymentMethod,
      note: paymentNote.trim(),
    };

    try {
      const response = await fetch(
        `/api/portal/tuition/${encodeURIComponent(finance.student_id)}/payments`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Idempotency-Key': paymentIdempotencyKey,
          },
          body: JSON.stringify(payment),
        },
      );
      const body: unknown = await response.json();

      if (!response.ok) {
        setPaymentError(getPaymentErrorMessage(body));
        return;
      }

      if (!isFinanceData(body)) {
        setPaymentError('Finance API trả về dữ liệu học phí không hợp lệ.');
        return;
      }

      setResult((current) =>
        current
          ? {
              ...current,
              finance: { ...current.finance, data: body },
            }
          : current,
      );
      setPaymentAmount('');
      setPaymentNote('');
      setPaymentIdempotencyKey(crypto.randomUUID());
      setPaymentSuccess(
        response.headers.get('x-idempotency-replayed') === 'true'
          ? 'Giao dịch đã được xử lý trước đó (Idempotency Replay).'
          : 'Đã ghi nhận giao dịch thanh toán.',
      );
      fetchSummary();
    } catch {
      setPaymentError('Không thể kết nối tới Portal BFF để ghi nhận thanh toán.');
    } finally {
      setPaymentSubmitting(false);
      fetchStatus();
    }
  };

  return (
    <div className="container">
      <header className="header">
        <div>
          <h1>Student Integration Portal</h1>
          <p>BFF Aggregator (:5000) → Academic API (:5001) &amp; Finance API (:5002)</p>
        </div>

        <div className="health-bar">
          {services.map((svc) => (
            <div key={svc.service} className="health-pill">
              <span className={`dot ${svc.up ? 'up' : 'down'}`} />
              <span>{svc.service}</span>
              <span className="meta">{svc.up ? `${svc.latency_ms}ms` : 'DOWN'}</span>
              <span className={`badge ${svc.circuit.state.toLowerCase()}`}>
                CB: {svc.circuit.state}
              </span>
            </div>
          ))}
        </div>
      </header>

      <section className="search-box">
        <form className="search-form" onSubmit={handleSubmit}>
          <input
            type="text"
            value={studentId}
            onChange={(e) => setStudentId(e.target.value)}
            placeholder="Nhập mã sinh viên (định dạng SVxxx, vd: SV001)"
          />
          <button type="submit" disabled={loading}>
            {loading ? 'Đang tra cứu...' : 'Tra cứu'}
          </button>
        </form>

        <div className="quick-pills">
          <span>Test nhanh:</span>
          {['SV001', 'SV002', 'SV003', 'SV004', 'SV999', 'ABC'].map((code) => (
            <button
              key={code}
              type="button"
              className="quick-btn"
              onClick={() => {
                setStudentId(code);
                runSearch(code);
              }}
            >
              {code}
            </button>
          ))}
          <button
            type="button"
            className="quick-btn"
            style={{ marginLeft: 'auto' }}
            onClick={() => {
              const next = !showSummary;
              setShowSummary(next);
              if (next) fetchSummary();
            }}
          >
            {showSummary ? 'Ẩn thống kê toàn trường' : 'Xem thống kê (/summary)'}
          </button>
        </div>
      </section>

      {showSummary && summary && (
        <section className="summary-strip">
          <div className="card">
            <div className="card-header">
              <h2>Thống kê Học vụ (Academic)</h2>
              <span className="meta">HTTP {summary.academic.status_code} · {summary.academic.latency_ms}ms</span>
            </div>
            {summary.academic.ok && summary.academic.data ? (
              <div className="summary-metrics">
                <div className="metric"><span>Tổng SV</span><strong>{summary.academic.data.total_students}</strong></div>
                <div className="metric"><span>Đang học</span><strong>{summary.academic.data.active_count}</strong></div>
                <div className="metric"><span>Bảo lưu</span><strong>{summary.academic.data.reserved_count}</strong></div>
                <div className="metric"><span>GPA TB</span><strong>{summary.academic.data.average_gpa}</strong></div>
              </div>
            ) : (
              <div className="alert-error">{summary.academic.error?.message}</div>
            )}
          </div>
          <div className="card">
            <div className="card-header">
              <h2>Thống kê Học phí (Finance)</h2>
              <span className="meta">HTTP {summary.finance.status_code} · {summary.finance.latency_ms}ms</span>
            </div>
            {summary.finance.ok && summary.finance.data ? (
              <div className="summary-metrics">
                <div className="metric"><span>Tài khoản</span><strong>{summary.finance.data.total_students}</strong></div>
                <div className="metric"><span>PAID / PARTIAL / UNPAID</span><strong>{summary.finance.data.paid_count} / {summary.finance.data.partial_count} / {summary.finance.data.unpaid_count}</strong></div>
                <div className="metric"><span>Đã thu</span><strong>{formatVnd(summary.finance.data.total_paid)}</strong></div>
                <div className="metric"><span>Còn nợ</span><strong>{formatVnd(summary.finance.data.total_remaining)}</strong></div>
              </div>
            ) : (
              <div className="alert-error">{summary.finance.error?.message}</div>
            )}
          </div>
        </section>
      )}

      {inputError && <div className="alert-error">{inputError}</div>}

      {result && (
        <>
          <div className="grid">
            <div className="card">
              <div className="card-header">
                <h2>Hồ sơ Học tập (Academic API)</h2>
                <span className="meta">
                  HTTP {result.academic.status_code} · {result.academic.latency_ms}ms
                </span>
              </div>

              {result.academic.ok && result.academic.data ? (
                <>
                  <div className="kv-list">
                    <div className="kv-row"><span>Mã sinh viên</span><strong>{result.academic.data.student_id}</strong></div>
                    <div className="kv-row"><span>Họ và tên</span><strong>{result.academic.data.full_name}</strong></div>
                    <div className="kv-row"><span>Ngày sinh</span><span>{result.academic.data.dob}</span></div>
                    <div className="kv-row"><span>Lớp / Ngành</span><span>{result.academic.data.class_name} — {result.academic.data.major}</span></div>
                    <div className="kv-row"><span>Email</span><span>{result.academic.data.email}</span></div>
                    <div className="kv-row"><span>GPA / Tín chỉ</span><span>{result.academic.data.gpa} ({result.academic.data.credits_completed} TC)</span></div>
                    <div className="kv-row"><span>Trạng thái</span><strong>{result.academic.data.academic_status}</strong></div>
                  </div>

                  {Array.isArray(result.academic.data.enrollments) && result.academic.data.enrollments.length > 0 && (
                    <div className="tx-list">
                      <div className="meta">Học phần đã đăng ký ({result.academic.data.enrollments.length})</div>
                      {result.academic.data.enrollments.map((course) => (
                        <div key={course.id} className="tx-item enrollment-item">
                          <div>
                            <strong>{course.course_code}</strong> · {course.course_name}
                          </div>
                          <div className="meta">
                            {course.credits} TC · Điểm: {course.grade !== null ? course.grade : 'Chưa có'}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              ) : (
                <div className="alert-error">
                  <strong>{result.academic.error?.error}:</strong> {result.academic.error?.message}
                </div>
              )}
            </div>

            <div className="card">
              <div className="card-header">
                <h2>Tình trạng Học phí (Finance API)</h2>
                <span className="meta">
                  HTTP {result.finance.status_code} · {result.finance.latency_ms}ms
                </span>
              </div>

              {result.finance.ok && result.finance.data ? (
                <>
                  <div className="kv-list">
                    <div className="kv-row"><span>Học kỳ</span><strong>{result.finance.data.semester}</strong></div>
                    <div className="kv-row"><span>Tổng học phí</span><span>{formatVnd(result.finance.data.total)}</span></div>
                    <div className="kv-row"><span>Đã đóng</span><span>{formatVnd(result.finance.data.paid)}</span></div>
                    <div className="kv-row"><span>Còn nợ</span><strong>{formatVnd(result.finance.data.remaining)}</strong></div>
                    <div className="kv-row">
                      <span>Trạng thái</span>
                      <span className={`badge ${result.finance.data.status.toLowerCase()}`}>
                        {result.finance.data.status}
                      </span>
                    </div>
                  </div>

                  <div className="tx-list">
                    <div className="meta">Lịch sử giao dịch ({result.finance.data.transactions.length})</div>
                    {result.finance.data.transactions.map((tx) => (
                      <div key={tx.id} className="tx-item">
                        <strong>{formatVnd(tx.amount)}</strong> · {tx.method}
                        <div className="meta">{tx.note} ({tx.paid_at})</div>
                      </div>
                    ))}
                  </div>

                  {paymentError && <div className="alert-error payment-alert">{paymentError}</div>}
                  {paymentSuccess && <div className="alert-success">{paymentSuccess}</div>}

                  {result.finance.data.remaining > 0 && (
                    <form className="payment-form" onSubmit={handlePaymentSubmit}>
                      <h3>Đóng học phí</h3>
                      <p className="payment-demo-note">
                        Giao dịch mô phỏng: hệ thống chỉ ghi nhận vào Finance API, chưa kết nối cổng thanh toán thật.
                      </p>
                      <label>
                        Số tiền (VND)
                        <input
                          type="number"
                          min="1"
                          max={result.finance.data.remaining}
                          step="1"
                          required
                          value={paymentAmount}
                          onChange={(e) => {
                            setPaymentAmount(e.target.value);
                            setPaymentIdempotencyKey(crypto.randomUUID());
                          }}
                          disabled={paymentSubmitting}
                        />
                      </label>
                      <label>
                        Phương thức thanh toán
                        <select
                          value={paymentMethod}
                          onChange={(e) => {
                            setPaymentMethod(e.target.value);
                            setPaymentIdempotencyKey(crypto.randomUUID());
                          }}
                          disabled={paymentSubmitting}
                        >
                          <option>Chuyển khoản VietQR</option>
                          <option>Ví MoMo</option>
                          <option>Tiền mặt</option>
                        </select>
                      </label>
                      <label>
                        Ghi chú (không bắt buộc)
                        <input
                          type="text"
                          value={paymentNote}
                          onChange={(e) => {
                            setPaymentNote(e.target.value);
                            setPaymentIdempotencyKey(crypto.randomUUID());
                          }}
                          disabled={paymentSubmitting}
                        />
                      </label>
                      <button className="payment-submit" type="submit" disabled={paymentSubmitting}>
                        {paymentSubmitting ? 'Đang ghi nhận...' : 'Ghi nhận thanh toán'}
                      </button>
                    </form>
                  )}
                </>
              ) : (
                <div className="alert-error">
                  <strong>{result.finance.error?.error}:</strong> {result.finance.error?.message}
                </div>
              )}
            </div>
          </div>

          <section className="inspector">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="meta">
                Correlation ID: <code>{result.correlation_id}</code>
              </span>
              <button type="button" className="quick-btn" onClick={() => setShowRaw((v) => !v)}>
                {showRaw ? 'Ẩn JSON tích hợp' : 'Xem JSON tích hợp (Inspector)'}
              </button>
            </div>
            {showRaw && <pre>{JSON.stringify(result, null, 2)}</pre>}
          </section>
        </>
      )}
    </div>
  );
}
