import './index.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { GuidePage } from './components/GuidePage';
import { initColorScheme } from './services/theme';

initColorScheme();

const rootElement = document.getElementById('root');
if (rootElement) {
  createRoot(rootElement).render(
    <StrictMode>
      <GuidePage />
    </StrictMode>
  );
}
