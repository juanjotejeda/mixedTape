import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { Consent } from './Consent';
import './styles.css';
import './pile/pile.css';
import './make.css';

// iPhones and iPads zoom into any text field set under 16px (the tape's name) and stay zoomed. This stops that
// auto-zoom only; Safari still lets people pinch to zoom.
if (/iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1))
  document.querySelector('meta[name=viewport]')?.setAttribute('content', 'width=device-width, initial-scale=1.0, maximum-scale=1');

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
    <Consent />
  </StrictMode>,
);
