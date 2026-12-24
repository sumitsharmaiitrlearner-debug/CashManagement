import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth, homeFor } from '../context/AuthContext';
import type { Role } from '../types';

const NAV: { to: string; label: string; roles: Role[] }[] = [
  { to: '/dashboard', label: 'Dashboard', roles: ['ADMIN'] },
  { to: '/approvals', label: 'Approvals', roles: ['MANAGER', 'ADMIN'] },
  { to: '/transactions', label: 'Transactions', roles: ['ADMIN'] },
  { to: '/categories', label: 'Categories', roles: ['ADMIN'] },
  { to: '/collect', label: 'New Collection', roles: ['STAFF', 'MANAGER', 'ADMIN'] },
  { to: '/my', label: 'My Collections', roles: ['STAFF', 'MANAGER', 'ADMIN'] },
];

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  if (!user) return null;

  const links = NAV.filter((item) => item.roles.includes(user.role));

  return (
    <div className="min-h-screen flex flex-col">
      <header className="bg-white border-b border-border sticky top-0 z-40">
        <div className="mx-auto max-w-6xl px-4 py-3 flex items-center gap-4 flex-wrap">
          <span className="font-bold text-lg text-primary select-none">₹ Cash Management</span>
          <nav className="flex items-center gap-1 flex-wrap">
            {links.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                className={({ isActive }) =>
                  `px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                    isActive ? 'bg-primary text-white' : 'text-gray-600 hover:bg-gray-100'
                  }`
                }
              >
                {link.label}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-3">
            <div className="text-right leading-tight hidden sm:block">
              <p className="text-sm font-medium text-gray-900">{user.name}</p>
              <p className="text-xs text-muted">{user.role}</p>
            </div>
            <button
              onClick={() => {
                logout();
                navigate('/login');
              }}
              className="text-sm font-medium text-gray-500 hover:text-gray-900 border border-border rounded-lg px-3 py-1.5"
            >
              Log out
            </button>
          </div>
        </div>
      </header>
      <main className="flex-1 mx-auto w-full max-w-6xl px-4 py-6">
        <Outlet />
      </main>
      <footer className="text-center text-xs text-muted py-4">
        Signed in as {user.login_id} · {homeFor(user.role).slice(1)}
      </footer>
    </div>
  );
}
