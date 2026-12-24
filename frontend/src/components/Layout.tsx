import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  LayoutDashboard,
  List,
  LogOut,
  Menu,
  PlusCircle,
  Tag,
  Users,
  Wallet,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { Role } from '../types';

interface NavItem {
  to: string;
  label: string;
  roles: Role[];
  icon: LucideIcon;
}

const NAV: NavItem[] = [
  { to: '/dashboard', label: 'Dashboard', roles: ['ADMIN'], icon: LayoutDashboard },
  { to: '/approvals', label: 'Approvals', roles: ['MANAGER', 'ADMIN'], icon: CheckCircle2 },
  { to: '/transactions', label: 'Transactions', roles: ['ADMIN'], icon: List },
  { to: '/staff', label: 'Staff', roles: ['MANAGER', 'ADMIN'], icon: Users },
  { to: '/categories', label: 'Categories', roles: ['ADMIN'], icon: Tag },
  { to: '/collect', label: 'New Collection', roles: ['STAFF', 'MANAGER', 'ADMIN'], icon: PlusCircle },
  { to: '/my', label: 'My Collections', roles: ['STAFF', 'MANAGER', 'ADMIN'], icon: Wallet },
];

function SidebarContent({ links, onNavigate }: { links: NavItem[]; onNavigate?: () => void }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  if (!user) return null;

  return (
    <>
      <div className="px-5 py-5 border-b border-border">
        <p className="font-bold text-lg text-primary select-none">₹ Cash Management</p>
        <p className="text-xs text-muted mt-0.5">Cash collection &amp; approvals</p>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {links.map((link) => {
          const Icon = link.icon;
          return (
            <NavLink
              key={link.to}
              to={link.to}
              onClick={onNavigate}
              className={({ isActive }) =>
                `flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-primary text-white shadow-sm'
                    : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              {link.label}
            </NavLink>
          );
        })}
      </nav>

      <div className="border-t border-border px-5 py-4">
        <p className="text-sm font-semibold text-gray-900 truncate">{user.name}</p>
        <p className="text-xs text-muted truncate">
          {user.login_id} · {user.role}
        </p>
        <button
          onClick={() => {
            logout();
            navigate('/login');
          }}
          className="mt-3 w-full flex items-center justify-center gap-1.5 text-sm font-medium text-gray-600 hover:text-gray-900 border border-border rounded-xl px-3 py-2 hover:bg-gray-50"
        >
          <LogOut className="w-4 h-4" /> Log out
        </button>
      </div>
    </>
  );
}

export default function Layout() {
  const { user } = useAuth();
  const [drawerOpen, setDrawerOpen] = useState(false);
  if (!user) return null;

  const links = NAV.filter((item) => item.roles.includes(user.role));

  return (
    <div className="min-h-screen bg-background">
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex fixed inset-y-0 left-0 z-30 w-60 flex-col bg-white border-r border-border">
        <SidebarContent links={links} />
      </aside>

      {/* Mobile top bar */}
      <header className="lg:hidden sticky top-0 z-30 flex items-center gap-3 bg-white border-b border-border px-4 py-3">
        <button
          onClick={() => setDrawerOpen(true)}
          className="p-1.5 rounded-lg text-gray-600 hover:bg-gray-100"
          aria-label="Open menu"
        >
          <Menu className="w-5 h-5" />
        </button>
        <span className="font-bold text-primary select-none">₹ Cash Management</span>
      </header>

      {/* Mobile drawer */}
      {drawerOpen && (
        <div className="lg:hidden fixed inset-0 z-50">
          <div className="absolute inset-0 bg-black/40" onClick={() => setDrawerOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-64 max-w-[80vw] bg-white shadow-xl flex flex-col">
            <button
              onClick={() => setDrawerOpen(false)}
              className="absolute top-4 right-3 p-1 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100"
              aria-label="Close menu"
            >
              <X className="w-5 h-5" />
            </button>
            <SidebarContent links={links} onNavigate={() => setDrawerOpen(false)} />
          </aside>
        </div>
      )}

      <div className="lg:pl-60">
        <main className="mx-auto w-full max-w-6xl px-4 py-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
