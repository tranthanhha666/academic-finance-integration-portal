import type { AcademicData, ServiceCallResult } from '../types/portal';

interface AcademicCardProps {
  academic: ServiceCallResult<AcademicData>;
}

export function AcademicCard({ academic }: AcademicCardProps) {
  return (
    <div className="card">
      <div className="card-header">
        <h2>Hồ sơ Học tập (Academic API)</h2>
        <span className="meta">
          HTTP {academic.status_code} · {academic.latency_ms}ms
        </span>
      </div>

      {academic.ok && academic.data ? (
        <>
          <div className="kv-list">
            <div className="kv-row">
              <span>Mã sinh viên</span>
              <strong>{academic.data.student_id}</strong>
            </div>
            <div className="kv-row">
              <span>Họ và tên</span>
              <strong>{academic.data.full_name}</strong>
            </div>
            <div className="kv-row">
              <span>Ngày sinh</span>
              <span>{academic.data.dob}</span>
            </div>
            <div className="kv-row">
              <span>Lớp / Ngành</span>
              <span>
                {academic.data.class_name} — {academic.data.major}
              </span>
            </div>
            <div className="kv-row">
              <span>Email</span>
              <span>{academic.data.email}</span>
            </div>
            <div className="kv-row">
              <span>GPA / Tín chỉ</span>
              <span>
                {academic.data.gpa} ({academic.data.credits_completed} TC)
              </span>
            </div>
            <div className="kv-row">
              <span>Trạng thái</span>
              <strong>{academic.data.academic_status}</strong>
            </div>
          </div>

          {Array.isArray(academic.data.enrollments) && academic.data.enrollments.length > 0 && (
            <div className="tx-list">
              <div className="meta">Học phần đã đăng ký ({academic.data.enrollments.length})</div>
              {academic.data.enrollments.map((course) => (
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
        <div className="alert-error" role="alert">
          <strong>{academic.error?.error}:</strong> {academic.error?.message}
        </div>
      )}
    </div>
  );
}
