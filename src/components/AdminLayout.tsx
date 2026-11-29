import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { LayoutDashboard, ClipboardList, Boxes, LogOut, Menu, X, ExternalLink } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

export default function AdminLayout({
  title,
  breadcrumb,
  actions,
  children,
}: {
  title: string;
  breadcrumb: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const navItems = [
    { to: '/admin', label: 'Overview', icon: LayoutDashboard },
    { to: '/admin/orders', label: 'Orders', icon: ClipboardList },
    { to: '/admin/inventory', label: 'Inventory', icon: Boxes },
  ];

  const handleSignOut = async () => {
    await logout();
    navigate('/admin/login');
  };

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#1C1917] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-60 bg-[#1C1917] text-[#FAF8F5] flex-col shrink-0 border-r border-[#292524]">
        <div className="h-16 px-6 flex items-center border-b border-[#292524]">
          <Link to="/admin" className="font-display text-xl font-bold tracking-tight text-[#FAF8F5]">
            Fornace Admin
          </Link>
        </div>

        <nav aria-label="Admin navigation" className="flex-1 px-3 py-5 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = location.pathname === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  active
                    ? 'bg-[#C83222] text-white'
                    : 'text-[#D6D3D1] hover:bg-[#292524] hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#292524] space-y-3 text-xs">
          <Link
            to="/"
            className="flex items-center justify-between text-[#A8A29E] hover:text-white px-2 py-1.5 rounded transition-colors"
          >
            <span>Storefront</span>
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
          <div className="px-2">
            <p className="font-medium text-[#FAF8F5] truncate">{user?.fullName}</p>
            <p className="text-[#A8A29E] truncate">{user?.email}</p>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg bg-[#292524] hover:bg-[#44403C] text-[#FAF8F5] text-xs font-semibold transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/50" onClick={() => setSidebarOpen(false)} />
          <aside className="relative w-64 bg-[#1C1917] text-[#FAF8F5] flex flex-col z-10">
            <div className="h-16 px-5 flex items-center justify-between border-b border-[#292524]">
              <span className="font-display text-lg font-bold">Fornace Admin</span>
              <button
                type="button"
                aria-label="Close sidebar"
                onClick={() => setSidebarOpen(false)}
                className="p-1.5 rounded hover:bg-[#292524]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = location.pathname === item.to;
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={() => setSidebarOpen(false)}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium ${
                      active ? 'bg-[#C83222] text-white' : 'text-[#D6D3D1] hover:bg-[#292524]'
                    }`}
                  >
                    <Icon className="w-4 h-4" aria-hidden="true" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
            <div className="p-4 border-t border-[#292524]">
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg bg-[#292524] text-white text-xs font-semibold"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Sign Out</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Viewport */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 bg-white border-b border-[#E7E5E4] px-4 sm:px-8 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open navigation"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-[#E7E5E4] text-[#1C1917]"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <p className="text-xs text-[#78716C] truncate">{breadcrumb}</p>
              <h1 className="font-display text-lg sm:text-xl font-bold text-[#1C1917] truncate">
                {title}
              </h1>
            </div>
          </div>

          {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
