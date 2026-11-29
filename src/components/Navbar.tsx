import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ShoppingBag, Menu, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useCart } from '../contexts/CartContext';

export default function Navbar() {
  const { user, logout } = useAuth();
  const { totalCount } = useCart();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isAdminRoute = location.pathname.startsWith('/admin');
  if (isAdminRoute) {
    return null;
  }

  const isActive = (path: string) =>
    location.pathname === path
      ? 'text-[#1C1917] font-semibold underline decoration-[#C83222] decoration-2 underline-offset-8'
      : 'text-[#57534E] hover:text-[#1C1917]';

  const handleLogout = async () => {
    await logout();
    setMobileOpen(false);
    navigate('/');
  };

  return (
    <header className="sticky top-0 z-40 bg-[#FAF8F5]/95 backdrop-blur-sm border-b border-[#E7E5E4]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line brand wordmark */}
        <Link
          to="/"
          className="font-display text-2xl font-bold tracking-tight text-[#1C1917] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C83222] rounded"
        >
          Fornace
        </Link>

        {/* Zone 2: 4-5 concise single-line nav links */}
        <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-7 text-sm font-medium">
          <Link to="/menu" className={`transition-colors whitespace-nowrap shrink-0 ${isActive('/menu')}`}>
            Menu
          </Link>
          <Link
            to="/build-pizza"
            className={`transition-colors whitespace-nowrap shrink-0 ${isActive('/build-pizza')}`}
          >
            Build Pizza
          </Link>
          {user && user.role === 'user' ? (
            <>
              <Link
                to="/dashboard"
                className={`transition-colors whitespace-nowrap shrink-0 ${isActive('/dashboard')}`}
              >
                My Orders
              </Link>
              <Link
                to="/profile"
                className={`transition-colors whitespace-nowrap shrink-0 ${isActive('/profile')}`}
              >
                Profile
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="text-[#57534E] hover:text-[#B91C1C] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Sign Out
              </button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className={`transition-colors whitespace-nowrap shrink-0 ${isActive('/login')}`}
              >
                Sign In
              </Link>
              <Link
                to="/admin/login"
                className="text-[#57534E] hover:text-[#1C1917] transition-colors whitespace-nowrap shrink-0"
              >
                Kitchen Admin
              </Link>
            </>
          )}
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex items-center gap-3 shrink-0">
          <Link
            to="/cart"
            aria-label={`View cart with ${totalCount} items`}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#C83222] hover:bg-[#A62618] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#C83222]"
          >
            <ShoppingBag className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Cart</span>
            <span className="font-mono-num">({totalCount})</span>
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className="md:hidden p-2 rounded-lg border border-[#E7E5E4] text-[#1C1917] hover:bg-[#F5F2EC]"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <nav
          aria-label="Mobile navigation"
          className="md:hidden border-t border-[#E7E5E4] bg-[#FAF8F5] px-4 py-4 flex flex-col gap-3 text-sm font-medium"
        >
          <Link to="/menu" onClick={() => setMobileOpen(false)} className="py-2 text-[#1C1917]">
            Menu
          </Link>
          <Link to="/build-pizza" onClick={() => setMobileOpen(false)} className="py-2 text-[#1C1917]">
            Build Pizza
          </Link>
          {user && user.role === 'user' ? (
            <>
              <Link to="/dashboard" onClick={() => setMobileOpen(false)} className="py-2 text-[#1C1917]">
                My Orders
              </Link>
              <Link to="/profile" onClick={() => setMobileOpen(false)} className="py-2 text-[#1C1917]">
                Profile
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="py-2 text-left text-[#B91C1C] font-semibold"
              >
                Sign Out
              </button>
            </>
          ) : (
            <>
              <Link to="/login" onClick={() => setMobileOpen(false)} className="py-2 text-[#1C1917]">
                Sign In
              </Link>
              <Link to="/register" onClick={() => setMobileOpen(false)} className="py-2 text-[#1C1917]">
                Create Account
              </Link>
              <Link to="/admin/login" onClick={() => setMobileOpen(false)} className="py-2 text-[#57534E]">
                Kitchen Admin
              </Link>
            </>
          )}
        </nav>
      )}
    </header>
  );
}
