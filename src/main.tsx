import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/tokens.css';
import './styles/app.css';
import './styles/pos.css';
import App from './App';
import { I18nProvider } from './i18n';
import { ThemeProvider } from './lib/theme';
import { AuthProvider } from './lib/auth';
import { ToastProvider } from './ui';
import { StoreProvider } from './lib/store';
import { CartProvider } from './lib/cart';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider><I18nProvider><ToastProvider><AuthProvider><StoreProvider><CartProvider><App /></CartProvider></StoreProvider></AuthProvider></ToastProvider></I18nProvider></ThemeProvider>
  </StrictMode>
);
