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

export interface TuitionSummary {
  total_students: number;
  paid_count: number;
  partial_count: number;
  unpaid_count: number;
  total_due: number;
  total_paid: number;
  total_remaining: number;
}

type PaymentInput = Pick<PaymentTransaction, 'amount' | 'method' | 'note'>;
type PaymentResult =
  | { kind: 'created'; tuition: TuitionRecord }
  | { kind: 'not-found' }
  | { kind: 'overpayment' };

export class TuitionRepository {
  constructor(private readonly db: DatabaseSync) {}

  getSummary(): TuitionSummary {
    return this.db.prepare(`
      WITH balances AS (
        SELECT a.total, COALESCE(SUM(p.amount), 0) AS paid
        FROM tuition_accounts AS a
        LEFT JOIN payment_transactions AS p ON p.student_id = a.student_id
        GROUP BY a.student_id, a.total
      )
      SELECT
        COUNT(*) AS total_students,
        COUNT(CASE WHEN paid >= total THEN 1 END) AS paid_count,
        COUNT(CASE WHEN paid > 0 AND paid < total THEN 1 END) AS partial_count,
        COUNT(CASE WHEN paid = 0 AND total > 0 THEN 1 END) AS unpaid_count,
        COALESCE(SUM(total), 0) AS total_due,
        COALESCE(SUM(paid), 0) AS total_paid,
        COALESCE(SUM(MAX(total - paid, 0)), 0) AS total_remaining
      FROM balances
    `).get() as unknown as TuitionSummary;
  }

  createAccount(account: AccountRow): TuitionRecord | null {
    const inserted = this.db.prepare(
      'INSERT INTO tuition_accounts (student_id, semester, total) VALUES (?, ?, ?) ON CONFLICT(student_id) DO NOTHING',
    ).run(account.student_id, account.semester, account.total);
    if (inserted.changes === 0) {
      return null;
    }
    return this.findByStudentId(account.student_id);
  }

  recordPayment(studentId: string, payment: PaymentInput): PaymentResult {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const current = this.findByStudentId(studentId);
      if (!current) {
        this.db.exec('ROLLBACK');
        return { kind: 'not-found' };
      }
      if (payment.amount > current.remaining) {
        this.db.exec('ROLLBACK');
        return { kind: 'overpayment' };
      }

      this.db.prepare(
        'INSERT INTO payment_transactions (student_id, amount, method, paid_at, note) VALUES (?, ?, ?, ?, ?)',
      ).run(studentId, payment.amount, payment.method, new Date().toISOString(), payment.note);

      const tuition = this.findByStudentId(studentId);
      if (!tuition) {
        throw new Error('Tuition account disappeared during payment');
      }

      this.db.exec('COMMIT');
      return { kind: 'created', tuition };
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }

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
