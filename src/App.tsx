import { useState } from 'react';
import { useStore } from './lib/store';
import { Designs } from './pages/Designs';
import { Market } from './pages/Market';
import { Review } from './pages/Review';
import { ec } from './pages/ui';

const ROLES = { designer: 'Designer', reviewer: 'Reviewer', organizer: 'Organizer' };
type Role = keyof typeof ROLES;

export function App() {
  const { state, reset } = useStore();
  const [role, setRole] = useState<Role>(() => (Object.keys(ROLES).includes(location.hash.slice(1)) ? (location.hash.slice(1) as Role) : 'designer'));
  const go = (r: Role) => { location.hash = r; setRole(r); };
  return (
    <>
      <header className="topbar">
        <div className="bar">
          <img src="/espotz-logo.svg" alt="Espotz" />
          <nav aria-label="View as">
            {(Object.keys(ROLES) as Role[]).map(r => <button key={r} type="button" aria-current={r === role ? 'page' : undefined} onClick={() => go(r)}>{ROLES[r]}</button>)}
          </nav>
          <p className={role === 'organizer' ? 'bar-end' : 'bar-end note'}>{role === 'organizer' ? <>Balance <strong className="balance">{ec(state.organizerEc)}</strong></> : 'Saved only in this browser'}</p>
        </div>
      </header>
      {role === 'designer' ? <Designs /> : role === 'reviewer' ? <Review /> : <Market />}
      <footer className="site-foot">
        <p>This is a prototype. The EC is play money, the teams are invented, and your work is saved only in this browser.</p>
        <button type="button" className="ghost flush" onClick={() => { if (window.confirm('Reset the prototype? Every design, picture and purchase you made here will be deleted for good.')) reset(); }}>Reset prototype</button>
      </footer>
    </>
  );
}
