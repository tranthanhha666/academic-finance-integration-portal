import { useEffect, useState, type FormEvent } from 'react';
import { AcademicCard } from './components/AcademicCard';
import { FinanceCard } from './components/FinanceCard';
import { HealthBar } from './components/HealthBar';
import { JsonInspector } from './components/JsonInspector';
import { SearchBar } from './components/SearchBar';
import { SummaryStrip } from './components/SummaryStrip';
import {
  fetchPortalSummary,
  fetchSystemStatus,
  lookupPortalStudent,
  submitTuitionPayment,
} from './services/portalApi';
import {
  formatVnd,
  type PortalResponse,
  type ServiceHealth,
  type SummaryResponse,
} from './types/portal';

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

  const refreshStatus = async () => {
    const nextServices = await fetchSystemStatus();
    if (nextServices) setServices(nextServices);
  };

  const refreshSummary = async () => {
    const nextSummary = await fetchPortalSummary();
    if (nextSummary) setSummary(nextSummary);
  };

  useEffect(() => {
    refreshStatus();
    refreshSummary();
    const timer = setInterval(refreshStatus, 5000);
    return () => clearInterval(timer);
  }, []);

  const runSearch = async (targetId: string) => {
    setLoading(true);
    setInputError(null);
    setPaymentError(null);
    setPaymentSuccess(null);
    setResult(null);

    const res = await lookupPortalStudent(targetId);
    if (!res.ok) {
      setInputError(res.error);
    } else {
      setResult(res.data);
    }
    setLoading(false);
    refreshStatus();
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
      setPaymentError(
        `Số tiền phải là số nguyên dương và không vượt quá ${formatVnd(finance.remaining)}.`,
      );
      setPaymentSuccess(null);
      return;
    }

    setPaymentSubmitting(true);
    setPaymentError(null);
    setPaymentSuccess(null);

    const res = await submitTuitionPayment(
      finance.student_id,
      { amount, method: paymentMethod, note: paymentNote.trim() },
      paymentIdempotencyKey,
    );

    if (!res.ok) {
      setPaymentError(res.error);
    } else {
      setResult((current) =>
        current ? { ...current, finance: { ...current.finance, data: res.data } } : current,
      );
      setPaymentAmount('');
      setPaymentNote('');
      setPaymentIdempotencyKey(crypto.randomUUID());
      setPaymentSuccess(
        res.replayed
          ? 'Giao dịch đã được xử lý trước đó (Idempotency Replay).'
          : 'Đã ghi nhận giao dịch thanh toán.',
      );
      refreshSummary();
    }

    setPaymentSubmitting(false);
    refreshStatus();
  };

  return (
    <div className="container">
      <header className="header">
        <div>
          <h1>Student Integration Portal</h1>
          <p>BFF Aggregator (:5000) → Academic API (:5001) &amp; Finance API (:5002)</p>
        </div>
        <HealthBar services={services} />
      </header>

      <main>
        <SearchBar
          studentId={studentId}
          loading={loading}
          showSummary={showSummary}
          onChangeStudentId={setStudentId}
          onSubmit={handleSubmit}
          onQuickSelect={(code) => {
            setStudentId(code);
            runSearch(code);
          }}
          onToggleSummary={() => {
            const next = !showSummary;
            setShowSummary(next);
            if (next) refreshSummary();
          }}
        />

        {showSummary && summary && <SummaryStrip summary={summary} />}

        {inputError && (
          <div className="alert-error" role="alert">
            {inputError}
          </div>
        )}

        {!result && !inputError && !loading && (
          <section className="empty-state" aria-label="Hướng dẫn tra cứu">
            <strong>Sẵn sàng tra cứu tích hợp</strong>
            <p>
              Nhập mã sinh viên dạng <code>SVxxx</code> hoặc chọn nút test nhanh phía trên để kiểm
              tra dữ liệu song song từ Academic API và Finance API.
            </p>
          </section>
        )}

        {result && (
          <>
            <div className="grid">
              <AcademicCard academic={result.academic} />
              <FinanceCard
                finance={result.finance}
                paymentAmount={paymentAmount}
                paymentMethod={paymentMethod}
                paymentNote={paymentNote}
                paymentSubmitting={paymentSubmitting}
                paymentError={paymentError}
                paymentSuccess={paymentSuccess}
                onChangeAmount={(v) => {
                  setPaymentAmount(v);
                  setPaymentIdempotencyKey(crypto.randomUUID());
                }}
                onChangeMethod={(v) => {
                  setPaymentMethod(v);
                  setPaymentIdempotencyKey(crypto.randomUUID());
                }}
                onChangeNote={(v) => {
                  setPaymentNote(v);
                  setPaymentIdempotencyKey(crypto.randomUUID());
                }}
                onSubmitPayment={handlePaymentSubmit}
              />
            </div>

            <JsonInspector
              result={result}
              showRaw={showRaw}
              onToggleRaw={() => setShowRaw((v) => !v)}
            />
          </>
        )}
      </main>
    </div>
  );
}
