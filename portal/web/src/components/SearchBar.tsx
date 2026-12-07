import type { FormEvent } from 'react';

const QUICK_TEST_CODES = ['SV001', 'SV002', 'SV003', 'SV004', 'SV999', 'ABC'] as const;

interface SearchBarProps {
  studentId: string;
  loading: boolean;
  showSummary: boolean;
  onChangeStudentId: (value: string) => void;
  onSubmit: (e: FormEvent) => void;
  onQuickSelect: (code: string) => void;
  onToggleSummary: () => void;
}

export function SearchBar({
  studentId,
  loading,
  showSummary,
  onChangeStudentId,
  onSubmit,
  onQuickSelect,
  onToggleSummary,
}: SearchBarProps) {
  return (
    <section className="search-box" aria-label="Tra cứu sinh viên">
      <form className="search-form" onSubmit={onSubmit}>
        <label htmlFor="student-id-input" className="sr-only">
          Mã sinh viên
        </label>
        <input
          id="student-id-input"
          type="text"
          value={studentId}
          onChange={(e) => onChangeStudentId(e.target.value)}
          placeholder="Nhập mã sinh viên (định dạng SVxxx, vd: SV001)"
          aria-label="Nhập mã sinh viên"
        />
        <button type="submit" disabled={loading}>
          {loading ? 'Đang tra cứu...' : 'Tra cứu'}
        </button>
      </form>

      <div className="quick-pills">
        <span>Test nhanh:</span>
        {QUICK_TEST_CODES.map((code) => (
          <button
            key={code}
            type="button"
            className="quick-btn"
            onClick={() => onQuickSelect(code)}
          >
            {code}
          </button>
        ))}
        <button
          type="button"
          className="quick-btn summary-toggle-btn"
          aria-expanded={showSummary}
          onClick={onToggleSummary}
        >
          {showSummary ? 'Ẩn thống kê toàn trường' : 'Xem thống kê (/summary)'}
        </button>
      </div>
    </section>
  );
}
