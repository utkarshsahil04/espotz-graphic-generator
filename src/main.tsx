import '@fontsource/anton/400.css';
import '@fontsource/archivo-black/400.css';
import '@fontsource/bebas-neue/400.css';
import '@fontsource/black-ops-one/400.css';
import '@fontsource/krona-one/400.css';
import '@fontsource/permanent-marker/400.css';
import '@fontsource/poppins/700.css';
import '@fontsource/rajdhani/700.css';
import '@fontsource/roboto-condensed/700.css';
import '@fontsource/russo-one/400.css';
import '@fontsource/saira-condensed/700.css';
import '@fontsource/teko/600.css';
import './styles.css';
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { StoreProvider, useStore } from './lib/store';
import { Designs } from './pages/Designs';
import { Market } from './pages/Market';
import { Review } from './pages/Review';
import { Choice, ec } from './pages/ui';
import { loadPosterFonts } from './poster/Poster';

const ROLES = { designer: 'Designer', reviewer: 'Reviewer', organizer: 'Organizer' };
type Role = keyof typeof ROLES;

function App() {
  const { state, reset } = useStore();
  const [role, setRole] = useState<Role>(() => (Object.keys(ROLES).includes(location.hash.slice(1)) ? (location.hash.slice(1) as Role) : 'designer'));
  const go = (r: Role) => { location.hash = r; setRole(r); };
  return (
    <>
      <header className="topbar">
        <img src="/espotz-logo.svg" alt="Espotz" />
        <Choice label="View as" value={role} options={ROLES} onChange={go} />
        <span className="spacer" />
        {role === 'organizer' && <span className="balance">{ec(state.organizerEc)}</span>}
        <span className="proto">Prototype with play EC <button type="button" onClick={() => { if (window.confirm('Reset the prototype? Your designs and purchases here will be deleted.')) reset(); }}>Reset</button></span>
      </header>
      {role === 'designer' ? <Designs /> : role === 'reviewer' ? <Review /> : <Market />}
    </>
  );
}

const root = createRoot(document.getElementById('root')!);
void loadPosterFonts().finally(() => root.render(<StoreProvider><App /></StoreProvider>));
