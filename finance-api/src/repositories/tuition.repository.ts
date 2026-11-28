import type { DatabaseSync } from 'node:sqlite';

export interface PaymentTransaction {
  id: number;
  amount: number;
  method: string;
  paid_at: string;
  note: string;
}

export interface TuitionRecord {
  student_id: string;
  semester: string;
  total: number;
  paid: number;
  remaining: number;
  status: 'PAID' | 'PARTIAL' | 'UNPAID';
  transactions: PaymentTransaction[];
}

interface AccountRow {
  student_id: string;
  semester: string;
  total: number;
}

export class TuitionRepository {
  constructor(private readonly db: DatabaseSync) {}

  findByStudentId(studentId: string): TuitionRecord | null {
    const account = this.db
      .prepare('SELECT student_id, semester, total FROM tuition_accounts WHERE student_id = ?')
      .get(studentId) as unknown as AccountRow | undefined;

    if (!account) {
      return null;
    }

    const transactions = this.db
      .prepare(
        'SELECT id, amount, method, paid_at, note FROM payment_transactions WHERE student_id = ? ORDER BY paid_at DESC',
      )
      .all(studentId) as unknown as PaymentTransaction[];

    const paid = transactions.reduce((sum, tx) => sum + tx.amount, 0);
    const remaining = Math.max(0, account.total - paid);
    const status: TuitionRecord['status'] =
      remaining === 0 ? 'PAID' : paid > 0 ? 'PARTIAL' : 'UNPAID';

    return {
      student_id: account.student_id,
      semester: account.semester,
      total: account.total,
      paid,
      remaining,
      status,
      transactions,
    };
  }
}
