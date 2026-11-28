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

export default function App() {
  const [studentId, setStudentId] = useState('SV001');
  const [loading, setLoading] = useState(false);
  const [inputError, setInputError] = useState<string | null>(null);
  const [result, setResult] = useState<PortalResponse | null>(null);
  const [services, setServices] = useState<ServiceHealth[]>([]);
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

  useEffect(() => {
    fetchStatus();
    const timer = setInterval(fetchStatus, 5000);
    return () => clearInterval(timer);
  }, []);

  const runSearch = async (targetId: string) => {
    setLoading(true);
    setInputError(null);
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
        </div>
      </section>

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
                <div className="kv-list">
                  <div className="kv-row"><span>Mã sinh viên</span><strong>{result.academic.data.student_id}</strong></div>
                  <div className="kv-row"><span>Họ và tên</span><strong>{result.academic.data.full_name}</strong></div>
                  <div className="kv-row"><span>Ngày sinh</span><span>{result.academic.data.dob}</span></div>
                  <div className="kv-row"><span>Lớp / Ngành</span><span>{result.academic.data.class_name} — {result.academic.data.major}</span></div>
                  <div className="kv-row"><span>Email</span><span>{result.academic.data.email}</span></div>
                  <div className="kv-row"><span>GPA / Tín chỉ</span><span>{result.academic.data.gpa} ({result.academic.data.credits_completed} TC)</span></div>
                  <div className="kv-row"><span>Trạng thái</span><strong>{result.academic.data.academic_status}</strong></div>
                </div>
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
