export interface StudentCreatedPayload {
  student_id: string;
  full_name: string;
  semester?: string;
  total?: number;
}

export interface StudentEventPublisher {
  publishStudentCreated(payload: StudentCreatedPayload, correlationId?: string): Promise<void>;
}

export class WebhookStudentEventPublisher implements StudentEventPublisher {
  constructor(
    private readonly webhookUrl: string,
    private readonly serviceApiKey: string = (process.env.SERVICE_API_KEY ?? '').trim(),
  ) {}

  async publishStudentCreated(payload: StudentCreatedPayload, correlationId?: string): Promise<void> {
    if (!this.webhookUrl) {
      return;
    }

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    };
    if (correlationId) {
      headers['X-Correlation-ID'] = correlationId;
    }
    if (this.serviceApiKey) {
      headers['X-Service-Key'] = this.serviceApiKey;
    }

    try {
      const response = await fetch(this.webhookUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          event: 'student.created',
          student_id: payload.student_id,
          full_name: payload.full_name,
          semester: payload.semester ?? process.env.DEFAULT_TUITION_SEMESTER ?? 'HK1-2026-2027',
          total: payload.total ?? Number(process.env.DEFAULT_TUITION_AMOUNT ?? 12000000),
        }),
        signal: AbortSignal.timeout(1500),
      });

      if (!response.ok) {
        console.warn(
          JSON.stringify({
            timestamp: new Date().toISOString(),
            service: 'academic-api',
            event: 'student.created',
            student_id: payload.student_id,
            correlation_id: correlationId ?? null,
            webhook_status: response.status,
          }),
        );
      }
    } catch (error) {
      console.warn(
        JSON.stringify({
          timestamp: new Date().toISOString(),
          service: 'academic-api',
          event: 'student.created',
          student_id: payload.student_id,
          correlation_id: correlationId ?? null,
          warning: error instanceof Error ? error.message : 'Webhook delivery failed',
        }),
      );
    }
  }
}
