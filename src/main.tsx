import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import { applyThemeMode, getSavedThemeMode } from './hooks/useTheme.ts';
import './index.css';

applyThemeMode(getSavedThemeMode());
registerSW({ immediate: true });

createRoot(document.getElementById('root')!).render(<App />);
