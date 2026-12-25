import './fonts';
import './styles.css';
import './editor.css';
import './sizes.css';
import './style-panel.css';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { StoreProvider } from './lib/store';
import { loadPosterFonts } from './poster/Poster';

const root = createRoot(document.getElementById('root')!);
void loadPosterFonts().finally(() => root.render(<StoreProvider><App /></StoreProvider>));
