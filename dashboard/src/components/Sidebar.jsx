/**
 * src/components/Sidebar.jsx
 * Navigation sidebar with active route highlighting.
 */
import { NavLink, useNavigate } from 'react-router-dom';
import { LayoutDashboard, BarChart2, User, LogOut, Briefcase } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const NAV = [
  { to: '/',        icon: LayoutDashboard, label: 'Board'   },
  { to: '/stats',   icon: BarChart2,       label: 'Stats'   },
  { to: '/profile', icon: User,            label: 'Profile' },
];

export default function Sidebar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => { logout(); navigate('/login'); };

  return (
    <aside className="sidebar">
      <div className="sidebar-logo">
        <Briefcase size={18} style={{verticalAlign:'middle',marginRight:6}}/>
        Job<span>Tracker</span>
      </div>

      <nav className="sidebar-nav">
        {NAV.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
          >
            <Icon size={17} />
            {label}
          </NavLink>
        ))}
      </nav>

      <div className="sidebar-footer">
        <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', padding: '0 0.5rem 0.75rem' }}>
          {user?.email}
        </div>
        <button className="nav-item w-full" onClick={handleLogout} style={{color:'var(--danger)'}}>
          <LogOut size={16} /> Logout
        </button>
      </div>
    </aside>
  );
}
