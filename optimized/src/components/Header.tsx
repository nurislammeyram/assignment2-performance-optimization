import { memo } from 'react';
import { NavLink } from 'react-router-dom';
import { useRenderCount } from '../perf/instrumentation';
import { loadAnalyticsPage, loadReportsPage } from '../routes';
import Clock from './Clock';

/**
 * ✅ React.memo: the header only depends on `total`, so it is skipped when App re-renders
 * because of search / sort / selection changes. (It deliberately takes no `children` prop –
 * JSX children are new objects on every render and would defeat memoization.)
 */
function Header({ total }: { total: number }) {
  useRenderCount('Header');
  return (
    <header className="app-header">
      <div className="brand">
        People Analytics <small>{total.toLocaleString('en-US')} employees · optimized build</small>
      </div>
      <nav>
        <NavLink to="/" end>
          Employees
        </NavLink>
        {/* ✅ prefetch the lazy chunk when the user shows intent (hover / keyboard focus) */}
        <NavLink to="/analytics" onMouseEnter={loadAnalyticsPage} onFocus={loadAnalyticsPage}>
          Analytics
        </NavLink>
        <NavLink to="/reports" onMouseEnter={loadReportsPage} onFocus={loadReportsPage}>
          Reports
        </NavLink>
      </nav>
      <Clock />
    </header>
  );
}

export default memo(Header);
