import { Link, useLocation } from 'react-router-dom';

export default function Footer() {
  const location = useLocation();
  if (location.pathname.startsWith('/admin')) {
    return null;
  }

  return (
    <footer className="border-t border-[#E7E5E4] bg-[#F5F2EC] mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 flex flex-col md:flex-row items-start md:items-center justify-between gap-8">
        <div>
          <p className="font-display text-xl font-bold text-[#1C1917]">Fornace Artisan Pizza</p>
          <p className="text-sm text-[#57534E] mt-1">
            48-hour cold-fermented sourdough · Baked to order at 485°C · Daily 11:00–23:30
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-6 text-sm text-[#57534E]">
          <Link to="/menu" className="hover:text-[#1C1917] transition-colors">
            Signature Menu
          </Link>
          <Link to="/build-pizza" className="hover:text-[#1C1917] transition-colors">
            Custom Pizza Builder
          </Link>
          <Link to="/dashboard" className="hover:text-[#1C1917] transition-colors">
            Order Tracking
          </Link>
          <Link to="/admin/login" className="hover:text-[#1C1917] transition-colors">
            Kitchen Admin
          </Link>
        </div>
      </div>
      <div className="border-t border-[#E7E5E4] py-4 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto flex flex-col sm:flex-row justify-between items-center gap-2 text-xs text-[#78716C]">
        <span>© {new Date().getFullYear()} Fornace Artisan Pizza Kitchen. All rights reserved.</span>
        <span>Free delivery on orders ₹499 and above</span>
      </div>
    </footer>
  );
}
