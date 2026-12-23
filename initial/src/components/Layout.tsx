import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { useRenderCount } from '../perf/instrumentation';

interface LayoutProps {
  now: Date;
  total: number;
  children: ReactNode;
}

export default function Layout({ now, total, children }: LayoutProps) {
  useRenderCount('Layout');
  return (
    <>
      <header className="app-header">
        <div className="brand">
          People Analytics <small>{total.toLocaleString('en-US')} employees · initial build</small>
        </div>
        <nav>
          <NavLink to="/" end>
            Employees
          </NavLink>
          <NavLink to="/analytics">Analytics</NavLink>
          <NavLink to="/reports">Reports</NavLink>
        </nav>
        {/* ❌ P1: the clock value comes from App state, so every tick re-renders the whole app */}
        <div className="clock">{now.toLocaleTimeString('en-GB')}</div>
      </header>
      <main>{children}</main>
    </>
  );
}
