import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';
import { resolveInitialLocaleRedirect } from './i18n';
import { initAnalytics } from './analytics';
import './styles.css';

resolveInitialLocaleRedirect();
initAnalytics();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
