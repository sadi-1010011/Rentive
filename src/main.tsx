import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import App from './App.tsx';
import { ErrorBoundary } from './components/shared/ErrorBoundary';
import { initTheme } from './hooks/useTheme';
import { tryAutoReloadForChunkError } from './lib/chunkRecovery';
import { queryClient } from './lib/queryClient';
import './index.css';

// Recover once automatically if a lazy-loaded Vite chunk is missing after a fresh deploy.
window.addEventListener('vite:preloadError', (event) => {
  if (tryAutoReloadForChunkError()) {
    event.preventDefault();
  }
});

initTheme();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </QueryClientProvider>
    </ErrorBoundary>
  </StrictMode>,
);
