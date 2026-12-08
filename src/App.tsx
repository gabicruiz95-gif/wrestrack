import { HashRouter, NavLink, Route, Routes } from 'react-router-dom';
import { StoreProvider } from './lib/store';
import Next from './screens/Next';
import Calendar from './screens/Calendar';
import History from './screens/History';
import Settings from './screens/Settings';
import Timeline from './screens/Timeline';

const tabs = [
  { to: '/', label: 'Siguiente', icon: '▶' },
  { to: '/calendario', label: 'Calendario', icon: '▦' },
  { to: '/historial', label: 'Historial', icon: '↺' },
  { to: '/ajustes', label: 'Ajustes', icon: '⚙' },
];

export default function App() {
  return (
    <StoreProvider>
      <HashRouter>
        <header className="topbar">
          <span className="logo">WRESTRACK</span>
        </header>
        <main>
          <Routes>
            <Route path="/" element={<Next />} />
            <Route path="/calendario" element={<Calendar />} />
            <Route path="/historial" element={<History />} />
            <Route path="/ajustes" element={<Settings />} />
            <Route path="/p/:id" element={<Timeline />} />
          </Routes>
        </main>
        <nav className="tabbar">
          {tabs.map((t) => (
            <NavLink key={t.to} to={t.to} end={t.to === '/'}>
              <span className="tab-icon">{t.icon}</span>
              <span>{t.label}</span>
            </NavLink>
          ))}
        </nav>
      </HashRouter>
    </StoreProvider>
  );
}
