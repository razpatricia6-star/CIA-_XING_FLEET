import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Truck, Users, Wallet,
  Wrench, FileText, LogOut, MapPin,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const NAV_ITEMS = [
  { to: '/',             label: 'Tableau de bord', icon: LayoutDashboard, roles: null },
  { to: '/camions',      label: 'Camions',          icon: Truck,           roles: ['administrateur','gestionnaire'] },
  { to: '/chauffeurs',   label: 'Chauffeurs',        icon: Users,           roles: ['administrateur','gestionnaire'] },
  { to: '/finances',     label: 'Dépenses',          icon: Wallet,          roles: ['administrateur','comptable'] },
  { to: '/maintenances', label: 'Maintenances',      icon: Wrench,          roles: ['administrateur','gestionnaire'] },
  { to: '/factures',     label: 'Factures',          icon: FileText,        roles: ['administrateur','comptable'] },
  { to: '/gps',          label: 'GPS & Rapports',    icon: MapPin,          roles: ['administrateur','gestionnaire'] },
  { to: '/suivi-gps',    label: 'Suivi GPS',         icon: MapPin,          roles: ['administrateur','gestionnaire'] },
];

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const visibleItems = NAV_ITEMS.filter(
    (item) => !item.roles || item.roles.includes(user?.role)
  );

  return (
    <div style={s.wrap}>
      <aside style={s.sidebar}>
        <div style={s.logoRow}>
          <div style={s.logoBox}><Truck size={18} color="#14181F" strokeWidth={2.5} /></div>
          <span style={s.brand}>FLEET</span>
        </div>

        <nav style={s.nav}>
          {visibleItems.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} end={to === '/'}
              style={({ isActive }) => ({ ...s.navItem, ...(isActive ? s.navActive : {}) })}>
              <Icon size={18} /><span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div style={s.userBox}>
          <div style={s.avatar}>{user?.nom?.[0]?.toUpperCase() || 'U'}</div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={s.userName}>{user?.nom} {user?.prenom}</div>
            <div style={s.userRole}>{user?.role}</div>
          </div>
          <button onClick={() => { logout(); navigate('/login'); }} style={s.logoutBtn}>
            <LogOut size={16} />
          </button>
        </div>
      </aside>

      <main style={s.main}><Outlet /></main>
    </div>
  );
}

const s = {
  wrap:     { display: 'flex', minHeight: '100vh', background: 'var(--bg-deep)' },
  sidebar:  { width: 240, flexShrink: 0, background: 'var(--bg-panel)', borderRight: '1px solid var(--border-soft)', display: 'flex', flexDirection: 'column', padding: '20px 14px', position: 'sticky', top: 0, height: '100vh' },
  logoRow:  { display: 'flex', alignItems: 'center', gap: 10, padding: '0 8px 24px 8px' },
  logoBox:  { width: 32, height: 32, borderRadius: 'var(--radius-sm)', background: 'var(--accent-route)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  brand:    { fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 15, letterSpacing: '0.06em' },
  nav:      { display: 'flex', flexDirection: 'column', gap: 2, flex: 1 },
  navItem:  { display: 'flex', alignItems: 'center', gap: 11, padding: '10px 12px', borderRadius: 'var(--radius-sm)', color: 'var(--text-secondary)', fontSize: 13.5, fontWeight: 500 },
  navActive:{ background: 'var(--accent-route-dim)', color: 'var(--accent-route)' },
  userBox:  { display: 'flex', alignItems: 'center', gap: 10, padding: '10px 8px', borderTop: '1px solid var(--border-soft)', marginTop: 12 },
  avatar:   { width: 32, height: 32, borderRadius: '50%', background: 'var(--bg-panel-alt)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 600, flexShrink: 0 },
  userName: { fontSize: 13, fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' },
  userRole: { fontSize: 11, color: 'var(--text-tertiary)', textTransform: 'capitalize' },
  logoutBtn:{ background: 'none', border: 'none', color: 'var(--text-secondary)', display: 'flex', padding: 6, borderRadius: 'var(--radius-sm)', flexShrink: 0 },
  main:     { flex: 1, padding: 32, minWidth: 0 },
};