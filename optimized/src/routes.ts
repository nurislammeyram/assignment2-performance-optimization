import { lazy } from 'react';

// ✅ Route-level code splitting. The loader functions are exported separately so the navigation
// can start downloading a chunk on hover/focus (prefetch) before the user actually clicks.
export const loadAnalyticsPage = () => import('./pages/AnalyticsPage');
export const loadReportsPage = () => import('./pages/ReportsPage');

export const AnalyticsPage = lazy(loadAnalyticsPage);
export const ReportsPage = lazy(loadReportsPage);
