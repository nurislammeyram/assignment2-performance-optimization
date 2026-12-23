import { Profiler, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { onRenderCallback } from './perf/instrumentation';
import App from './App';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Profiler id="App" onRender={onRenderCallback}>
      <App />
    </Profiler>
  </StrictMode>,
);
