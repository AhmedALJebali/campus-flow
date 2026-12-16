import '@fontsource/figtree/400.css';
import '@fontsource/figtree/500.css';
import '@fontsource/figtree/600.css';
import '@fontsource/figtree/700.css';
import '@fontsource/plus-jakarta-sans/500.css';
import '@fontsource/plus-jakarta-sans/600.css';
import './styles/index.css';
import { readEnv } from './lib/env';

const root = document.getElementById('root')!;

try {
  readEnv();
  const { mount } = await import('./app/bootstrap');
  mount(root);
} catch (err) {
  console.error(err);
  const box = document.createElement('div');
  box.setAttribute('role', 'alert');
  box.style.cssText = 'max-width:640px;margin:10vh auto;padding:24px;font-family:Figtree,sans-serif;white-space:pre-wrap';
  box.textContent = err instanceof Error ? err.message : String(err);
  root.replaceChildren(box);
}
