import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './components/App.tsx'

const init = () =>
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );

const debug = import.meta.env.DEV && new URLSearchParams(location.search).has('debug');
if (debug) {
  const root = document.getElementById('root');
  if (root) root.style.maxWidth = 'none';
}

if (localStorage.getItem('first-use') !== null)
  init();

document.getElementById("open")?.addEventListener("click", () => {
  localStorage.setItem('first-use', ""+new Date().getTime());
  localStorage.setItem('token', crypto.randomUUID());
  init();
});
