import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import '@fontsource/plus-jakarta-sans/400.css';
import '@fontsource/plus-jakarta-sans/600.css';
import '@fontsource/plus-jakarta-sans/700.css';
import '@fontsource/cormorant-garamond/700.css';
import '@fontsource/jetbrains-mono/500.css';
import './index.css';
import './caro-mobile.css';

createRoot(document.getElementById('root')!).render(<App />);
