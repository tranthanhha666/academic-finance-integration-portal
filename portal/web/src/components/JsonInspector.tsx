import type { PortalResponse } from '../types/portal';

interface JsonInspectorProps {
  result: PortalResponse;
  showRaw: boolean;
  onToggleRaw: () => void;
}

export function JsonInspector({ result, showRaw, onToggleRaw }: JsonInspectorProps) {
  return (
    <section className="inspector" aria-label="Trình kiểm tra JSON tổng hợp">
      <div className="inspector-header">
        <span className="meta">
          Correlation ID: <code>{result.correlation_id}</code>
        </span>
        <button
          type="button"
          className="quick-btn"
          aria-expanded={showRaw}
          onClick={onToggleRaw}
        >
          {showRaw ? 'Ẩn JSON tích hợp' : 'Xem JSON tích hợp (Inspector)'}
        </button>
      </div>
      {showRaw && <pre>{JSON.stringify(result, null, 2)}</pre>}
    </section>
  );
}
