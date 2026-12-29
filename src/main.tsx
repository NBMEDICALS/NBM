import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { applyTheme, loadStoredTheme } from './utils/themeManager';

applyTheme(loadStoredTheme());

createRoot(document.getElementById('root')!).render(<App />);
