export interface ServiceHealth {
  service: string;
  url: string;
  up: boolean;
  latency_ms: number;
  circuit: {
    state: 'CLOSED' | 'OPEN' | 'HALF_OPEN';
    failure_count: number;
  };
}

export interface Enrollment {
  id: number;
  course_code: string;
  course_name: string;
  credits: number;
  grade: number | null;
}

export interface AcademicData {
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

export interface PaymentTransaction {
  id: number;
  amount: number;
  method: string;
  paid_at: string;
  note: string;
}

export interface FinanceData {
  student_id: string;
  semester: string;
  total: number;
  paid: number;
  remaining: number;
  status: 'PAID' | 'PARTIAL' | 'UNPAID';
  transactions: PaymentTransaction[];
}

export interface TuitionPayment {
  amount: number;
  method: string;
  note: string;
}

export interface ServiceCallResult<T> {
  ok: boolean;
  status_code: number;
  latency_ms: number;
  circuit_state: 'CLOSED' | 'OPEN' | 'HALF_OPEN';
  data: T | null;
  error: { error: string; message: string } | null;
}

export interface PortalResponse {
  correlation_id: string;
  student_id: string;
  academic: ServiceCallResult<AcademicData>;
  finance: ServiceCallResult<FinanceData>;
}

export interface SummaryResponse {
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

export const formatVnd = (amount: number): string =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount);

export const isFinanceData = (value: unknown): value is FinanceData => {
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

export const getPaymentErrorMessage = (value: unknown): string => {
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
