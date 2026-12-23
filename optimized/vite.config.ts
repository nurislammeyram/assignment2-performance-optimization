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
      visualizer({ filename: 'bundle-report/stats.html', template: 'treemap', gzipSize: true, title: 'Optimized version – bundle' }),
  ],
  resolve: {
    alias: mode === 'profile' ? [{ find: /^react-dom\/client$/, replacement: 'react-dom/profiling' }] : [],
  },
  build: {
    outDir: mode === 'profile' ? 'dist-profile' : 'dist',
    rolldownOptions: {
      output: {
        // ✅ Long-term caching: React + router change rarely, so they get their own chunk.
        // Heavy libraries (recharts, jsPDF) are NOT listed here – they are reached only through
        // dynamic import() and therefore end up in lazily loaded chunks automatically.
        codeSplitting: {
          groups: [{ name: 'react-vendor', test: /node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/ }],
        },
      },
    },
  },
}));
