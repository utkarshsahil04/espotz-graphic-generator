import { useState } from 'react';
import { useStore } from './lib/store';
import { Designs } from './pages/Designs';
import { Market } from './pages/Market';
import { Review } from './pages/Review';
import { Choice, ec } from './pages/ui';

const ROLES = { designer: 'Designer', reviewer: 'Reviewer', organizer: 'Organizer' };
type Role = keyof typeof ROLES;

export function App() {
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
        <span className="proto">Prototype with play EC. Work is saved only in this browser. <button type="button" onClick={() => { if (window.confirm('Reset the prototype? Your designs and purchases here will be deleted.')) reset(); }}>Reset</button></span>
      </header>
      {role === 'designer' ? <Designs /> : role === 'reviewer' ? <Review /> : <Market />}
    </>
  );
}
