import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './styles.css';
import './pile/pile.css';
import './make.css';

// Test only: ?clearbox shows the clear plastic box on the home page.
if (new URLSearchParams(location.search).has('clearbox')) document.documentElement.classList.add('clearbox');

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
