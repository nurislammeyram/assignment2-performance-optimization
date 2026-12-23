import { memo } from 'react';
import { useRenderCount } from '../perf/instrumentation';

function PerformanceBar({ value }: { value: number }) {
  useRenderCount('PerformanceBar');
  const hue = ((value - 1) / 4) * 120; // red -> green
  return (
    <div className="perf">
      <div className="perf-track">
        <span style={{ width: `${(value / 5) * 100}%`, background: `hsl(${hue} 60% 45%)` }} />
      </div>
      {value.toFixed(1)}
    </div>
  );
}

export default memo(PerformanceBar);
