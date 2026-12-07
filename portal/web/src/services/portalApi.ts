import {
  getPaymentErrorMessage,
  isFinanceData,
  type FinanceData,
  type PortalResponse,
  type ServiceHealth,
  type SummaryResponse,
  type TuitionPayment,
} from '../types/portal';

export async function fetchSystemStatus(): Promise<ServiceHealth[] | null> {
  try {
    const res = await fetch('/api/system/status');
    if (!res.ok) return null;
    const json = (await res.json()) as { services?: ServiceHealth[] };
    return json.services ?? [];
  } catch {
    return null;
  }
}

export async function fetchPortalSummary(): Promise<SummaryResponse | null> {
  try {
    const res = await fetch('/api/portal/summary');
    if (!res.ok) return null;
    return (await res.json()) as SummaryResponse;
  } catch {
    return null;
  }
}

export async function lookupPortalStudent(
  studentId: string,
): Promise<{ ok: true; data: PortalResponse } | { ok: false; error: string }> {
  try {
    const res = await fetch(`/api/portal/students/${encodeURIComponent(studentId.trim())}`);
    const json = (await res.json()) as PortalResponse & { error?: string; message?: string };
    if (!res.ok) {
      return {
        ok: false,
        error: `${json.error ?? 'ERROR'}: ${json.message ?? 'Yêu cầu không hợp lệ.'}`,
      };
    }
    return { ok: true, data: json };
  } catch {
    return {
      ok: false,
      error: 'Không thể kết nối tới Portal BFF (cổng 5000).',
    };
  }
}

export async function submitTuitionPayment(
  studentId: string,
  payment: TuitionPayment,
  idempotencyKey: string,
): Promise<
  | { ok: true; data: FinanceData; replayed: boolean }
  | { ok: false; error: string }
> {
  try {
    const response = await fetch(
      `/api/portal/tuition/${encodeURIComponent(studentId)}/payments`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idempotencyKey,
        },
        body: JSON.stringify(payment),
      },
    );
    const body: unknown = await response.json();

    if (!response.ok) {
      return { ok: false, error: getPaymentErrorMessage(body) };
    }

    if (!isFinanceData(body)) {
      return { ok: false, error: 'Finance API trả về dữ liệu học phí không hợp lệ.' };
    }

    return {
      ok: true,
      data: body,
      replayed: response.headers.get('x-idempotency-replayed') === 'true',
    };
  } catch {
    return {
      ok: false,
      error: 'Không thể kết nối tới Portal BFF để ghi nhận thanh toán.',
    };
  }
}
