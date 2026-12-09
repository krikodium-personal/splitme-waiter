import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, HashRouter } from 'react-router-dom';
import App from './App';
import './index.css';

// App nativa (Capacitor): se sirve desde la raíz del paquete, así que se usa HashRouter sin basename
const isNative = import.meta.env.MODE === 'native';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {isNative ? (
      <HashRouter>
        <App />
      </HashRouter>
    ) : (
      <BrowserRouter basename="/waiter">
        <App />
      </BrowserRouter>
    )}
  </StrictMode>
);
