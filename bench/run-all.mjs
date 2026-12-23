// Runs the complete measurement pipeline. Build both apps first: `npm run build-apps`.
import { runBundleAnalysis } from './bundle-analysis.mjs';
import { runInteractions } from './interactions.mjs';
import { runLighthouse } from './lighthouse.mjs';
import { runScreenshots } from './screenshots.mjs';
import { runRenderBreakdown } from './render-breakdown.mjs';
import { renderCharts } from './charts.mjs';
import { buildReport } from './report.mjs';

runBundleAnalysis();
await runInteractions();
await runRenderBreakdown();
await runLighthouse();
await runScreenshots();
await renderCharts();
buildReport();
process.exit(0);
