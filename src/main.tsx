import '@fontsource-variable/gabarito';
import '@fontsource-variable/onest';
import './styles/tokens.css';
import './styles/base.css';
import { createRoot } from 'react-dom/client';
import { getAll, initStore } from './lib/store';
import { initSync } from './lib/sync';
import { loadDemo } from './lib/demo';
import { App } from './app/App';

await initStore();
if ((__PREVIEW__ || new URLSearchParams(location.search).has('demo')) && !getAll('tasks').length) loadDemo();
createRoot(document.getElementById('root')!).render(<App />);
initSync();
