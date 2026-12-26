import { createRoot } from 'react-dom/client';
import '@fontsource-variable/archivo/wght.css';
import './estilo.css';
import { App } from './interface/App.jsx';

createRoot(document.getElementById('raiz')).render(<App />);
