import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { visualizer } from 'rollup-plugin-visualizer';

// Modes:
//   production (default) -> dist/          : the build that is measured with Lighthouse and bundle analysis
//   profile              -> dist-profile/  : same code, but uses the React profiling build so that
//                                            <Profiler onRender> reports commit durations in production
export default defineConfig(({ mode }) => ({
  plugins: [
    react(),
    mode === 'production' &&
      visualizer({ filename: 'bundle-report/stats.html', template: 'treemap', gzipSize: true, title: 'Initial version – bundle' }),
  ],
  resolve: {
    alias: mode === 'profile' ? [{ find: /^react-dom\/client$/, replacement: 'react-dom/profiling' }] : [],
  },
  build: {
    outDir: mode === 'profile' ? 'dist-profile' : 'dist',
    chunkSizeWarningLimit: 4000,
  },
}));
