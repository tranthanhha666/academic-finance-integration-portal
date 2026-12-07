import type { ServiceHealth } from '../types/portal';

interface HealthBarProps {
  services: ServiceHealth[];
}

export function HealthBar({ services }: HealthBarProps) {
  return (
    <div className="health-bar" aria-label="Trạng thái các dịch vụ nguồn">
      {services.map((svc) => (
        <div key={svc.service} className="health-pill">
          <span className={`dot ${svc.up ? 'up' : 'down'}`} aria-hidden="true" />
          <span>{svc.service}</span>
          <span className="meta">{svc.up ? `${svc.latency_ms}ms` : 'DOWN'}</span>
          <span className={`badge ${svc.circuit.state.toLowerCase()}`}>
            CB: {svc.circuit.state}
          </span>
        </div>
      ))}
    </div>
  );
}
