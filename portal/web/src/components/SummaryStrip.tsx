import { formatVnd, type SummaryResponse } from '../types/portal';

interface SummaryStripProps {
  summary: SummaryResponse;
}

export function SummaryStrip({ summary }: SummaryStripProps) {
  return (
    <section className="summary-strip" aria-label="Thống kê toàn trường">
      <div className="card">
        <div className="card-header">
          <h2>Thống kê Học vụ (Academic)</h2>
          <span className="meta">
            HTTP {summary.academic.status_code} · {summary.academic.latency_ms}ms
          </span>
        </div>
        {summary.academic.ok && summary.academic.data ? (
          <div className="summary-metrics">
            <div className="metric">
              <span>Tổng SV</span>
              <strong>{summary.academic.data.total_students}</strong>
            </div>
            <div className="metric">
              <span>Đang học</span>
              <strong>{summary.academic.data.active_count}</strong>
            </div>
            <div className="metric">
              <span>Bảo lưu</span>
              <strong>{summary.academic.data.reserved_count}</strong>
            </div>
            <div className="metric">
              <span>GPA TB</span>
              <strong>{summary.academic.data.average_gpa}</strong>
            </div>
          </div>
        ) : (
          <div className="alert-error" role="alert">
            {summary.academic.error?.message}
          </div>
        )}
      </div>

      <div className="card">
        <div className="card-header">
          <h2>Thống kê Học phí (Finance)</h2>
          <span className="meta">
            HTTP {summary.finance.status_code} · {summary.finance.latency_ms}ms
          </span>
        </div>
        {summary.finance.ok && summary.finance.data ? (
          <div className="summary-metrics">
            <div className="metric">
              <span>Tài khoản</span>
              <strong>{summary.finance.data.total_students}</strong>
            </div>
            <div className="metric">
              <span>PAID / PARTIAL / UNPAID</span>
              <strong>
                {summary.finance.data.paid_count} / {summary.finance.data.partial_count} /{' '}
                {summary.finance.data.unpaid_count}
              </strong>
            </div>
            <div className="metric">
              <span>Đã thu</span>
              <strong>{formatVnd(summary.finance.data.total_paid)}</strong>
            </div>
            <div className="metric">
              <span>Còn nợ</span>
              <strong>{formatVnd(summary.finance.data.total_remaining)}</strong>
            </div>
          </div>
        ) : (
          <div className="alert-error" role="alert">
            {summary.finance.error?.message}
          </div>
        )}
      </div>
    </section>
  );
}
