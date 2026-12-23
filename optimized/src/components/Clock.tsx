import { useEffect, useState } from 'react';
import { useRenderCount } from '../perf/instrumentation';

/**
 * ✅ State colocation: the ticking clock owns its own state, so a tick re-renders only this
 * tiny component instead of the entire application (P1 in the initial version).
 */
export default function Clock() {
  useRenderCount('Clock');
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);
  return <div className="clock">{now.toLocaleTimeString('en-GB')}</div>;
}
