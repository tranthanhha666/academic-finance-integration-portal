import type { FormEvent } from 'react';
import { formatVnd, type FinanceData, type ServiceCallResult } from '../types/portal';

interface FinanceCardProps {
  finance: ServiceCallResult<FinanceData>;
  paymentAmount: string;
  paymentMethod: string;
  paymentNote: string;
  paymentSubmitting: boolean;
  paymentError: string | null;
  paymentSuccess: string | null;
  onChangeAmount: (value: string) => void;
  onChangeMethod: (value: string) => void;
  onChangeNote: (value: string) => void;
  onSubmitPayment: (e: FormEvent) => void;
}

export function FinanceCard({
  finance,
  paymentAmount,
  paymentMethod,
  paymentNote,
  paymentSubmitting,
  paymentError,
  paymentSuccess,
  onChangeAmount,
  onChangeMethod,
  onChangeNote,
  onSubmitPayment,
}: FinanceCardProps) {
  return (
    <div className="card">
      <div className="card-header">
        <h2>Tình trạng Học phí (Finance API)</h2>
        <span className="meta">
          HTTP {finance.status_code} · {finance.latency_ms}ms
        </span>
      </div>

      {finance.ok && finance.data ? (
        <>
          <div className="kv-list">
            <div className="kv-row">
              <span>Học kỳ</span>
              <strong>{finance.data.semester}</strong>
            </div>
            <div className="kv-row">
              <span>Tổng học phí</span>
              <span>{formatVnd(finance.data.total)}</span>
            </div>
            <div className="kv-row">
              <span>Đã đóng</span>
              <span>{formatVnd(finance.data.paid)}</span>
            </div>
            <div className="kv-row">
              <span>Còn nợ</span>
              <strong>{formatVnd(finance.data.remaining)}</strong>
            </div>
            <div className="kv-row">
              <span>Trạng thái</span>
              <span className={`badge ${finance.data.status.toLowerCase()}`}>
                {finance.data.status}
              </span>
            </div>
          </div>

          <div className="tx-list">
            <div className="meta">Lịch sử giao dịch ({finance.data.transactions.length})</div>
            {finance.data.transactions.length === 0 ? (
              <p className="empty-inline">Chưa có giao dịch thanh toán nào.</p>
            ) : (
              finance.data.transactions.map((tx) => (
                <div key={tx.id} className="tx-item">
                  <strong>{formatVnd(tx.amount)}</strong> · {tx.method}
                  <div className="meta">
                    {tx.note || 'Không có ghi chú'} ({tx.paid_at})
                  </div>
                </div>
              ))
            )}
          </div>

          {paymentError && (
            <div className="alert-error payment-alert" role="alert">
              {paymentError}
            </div>
          )}
          {paymentSuccess && (
            <div className="alert-success" role="status" aria-live="polite">
              {paymentSuccess}
            </div>
          )}

          {finance.data.remaining > 0 && (
            <form className="payment-form" onSubmit={onSubmitPayment}>
              <h3>Đóng học phí</h3>
              <p className="payment-demo-note">
                Giao dịch mô phỏng: hệ thống ghi nhận vào Finance API kèm Idempotency-Key chống gửi trùng.
              </p>
              <label>
                Số tiền (VND)
                <input
                  type="number"
                  min="1"
                  max={finance.data.remaining}
                  step="1"
                  required
                  value={paymentAmount}
                  onChange={(e) => onChangeAmount(e.target.value)}
                  disabled={paymentSubmitting}
                />
              </label>
              <label>
                Phương thức thanh toán
                <select
                  value={paymentMethod}
                  onChange={(e) => onChangeMethod(e.target.value)}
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
                  onChange={(e) => onChangeNote(e.target.value)}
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
        <div className="alert-error" role="alert">
          <strong>{finance.error?.error}:</strong> {finance.error?.message}
        </div>
      )}
    </div>
  );
}
