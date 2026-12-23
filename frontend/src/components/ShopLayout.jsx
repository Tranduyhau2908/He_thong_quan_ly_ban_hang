import { useState, useEffect } from 'react';
import { Link, NavLink, Outlet, useNavigate, useSearchParams } from 'react-router-dom';
import { ShoppingBag, Search, User, ShieldCheck } from 'lucide-react';
import { useCart } from '../context/CartContext';
import ShopChatWidget from './ShopChatWidget';

export default function ShopLayout() {
  const { totalCount } = useCart();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [searchTerm, setSearchTerm] = useState(searchParams.get('search') || '');

  useEffect(() => {
    setSearchTerm(searchParams.get('search') || '');
  }, [searchParams]);

  const handleSearch = (e) => {
    e.preventDefault();
    const q = searchTerm.trim();
    navigate(q ? `/shop?search=${encodeURIComponent(q)}` : '/shop');
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#FAF9F6] text-[#17231C]">
      {/* Thin Dark Forest Top Utility Strip */}
      <div className="bg-[#173B28] text-[#D7E6DC]">
        <div className="mx-auto flex h-8 max-w-6xl items-center justify-between px-4 text-[11px] sm:px-6">
          <span className="tracking-wide">TIỆM NHỎ · ĐỒ DÙNG HẰNG NGÀY</span>
          <div className="flex items-center gap-4">
            <span className="hidden sm:inline">Mua sắm trực tuyến</span>
            <Link
              to="/login"
              className="inline-flex items-center gap-1 font-medium text-white/90 hover:text-white hover:underline"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Nhân viên / Quản trị
            </Link>
          </div>
        </div>
      </div>

      {/* Main White Sticky Header */}
      <header className="sticky top-0 z-30 border-b border-[#E7E5DE] bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          {/* Logo + Primary Links */}
          <div className="flex items-center gap-6">
            <Link to="/shop" className="flex shrink-0 items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#173B28] text-white">
                <ShoppingBag className="h-4 w-4" />
              </span>
              <span className="text-lg font-bold tracking-tight text-[#173B28]">
                TIỆM NHỎ<span className="text-[#4E8C62]">.</span>
              </span>
            </Link>

            <nav className="hidden items-center gap-5 text-sm md:flex">
              <NavLink
                to="/shop"
                end
                className={({ isActive }) =>
                  isActive
                    ? 'font-semibold text-[#173B28]'
                    : 'text-[#5C6B62] transition-colors hover:text-[#173B28]'
                }
              >
                Cửa hàng
              </NavLink>
              <a
                href="/shop#danh-muc"
                className="text-[#5C6B62] transition-colors hover:text-[#173B28]"
              >
                Danh mục
              </a>
            </nav>
          </div>

          {/* Centered Search Pill */}
          <form onSubmit={handleSearch} className="hidden max-w-md flex-1 sm:block">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-2.5 h-4 w-4 text-[#7E8D84]" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Tìm nước suối, mì gói, sữa, bánh..."
                className="w-full rounded-full border border-[#E6E4DD] bg-[#F5F4F0] py-2 pl-10 pr-4 text-sm text-[#17231C] placeholder:text-[#86948B] focus:border-[#173B28] focus:bg-white focus:outline-none"
              />
            </div>
          </form>

          {/* Right Account + Cart Pill */}
          <div className="flex items-center gap-2.5">
            <NavLink
              to="/shop/orders"
              className={({ isActive }) =>
                `inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-[#EEF3EE] text-[#173B28]'
                    : 'text-[#4B5A51] hover:bg-[#F3F2EE] hover:text-[#173B28]'
                }`
              }
            >
              <User className="h-4 w-4" />
              <span className="hidden sm:inline">Đơn của tôi</span>
            </NavLink>

            <Link
              to="/shop/cart"
              className="inline-flex items-center gap-2 rounded-full bg-[#DFECDF] px-3.5 py-2 text-sm font-semibold text-[#173B28] transition-colors hover:bg-[#CFE3CF]"
            >
              <ShoppingBag className="h-4 w-4" />
              <span>Giỏ hàng</span>
              <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#173B28] px-1.5 text-[11px] font-bold text-white tabular-nums">
                {totalCount}
              </span>
            </Link>
          </div>
        </div>

        {/* Mobile Search Bar */}
        <form onSubmit={handleSearch} className="border-t border-[#EFECE4] px-4 py-2 sm:hidden">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#7E8D84]" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Tìm sản phẩm..."
              className="w-full rounded-full border border-[#E6E4DD] bg-[#F5F4F0] py-1.5 pl-9 pr-4 text-sm focus:border-[#173B28] focus:bg-white focus:outline-none"
            />
          </div>
        </form>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-7 sm:px-6">
        <Outlet />
      </main>

      {/* Dark Forest Pine Footer */}
      <footer className="mt-12 bg-[#173B28] text-[#D2E2D7]">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-6 text-xs sm:flex-row sm:px-6">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-white/15 text-white">
              <ShoppingBag className="h-3.5 w-3.5" />
            </span>
            <span className="text-base font-bold tracking-wide text-white">TIỆM NHỎ.</span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-4 text-[#B7CEBF]">
            <Link to="/shop" className="hover:text-white">
              Cửa hàng
            </Link>
            <span>/</span>
            <Link to="/shop/cart" className="hover:text-white">
              Giỏ hàng & thanh toán
            </Link>
            <span>/</span>
            <Link to="/shop/orders" className="hover:text-white">
              Tra cứu đơn hàng
            </Link>
          </div>

          <p className="text-[#9AB5A4]">TIỆM NHỎ © 2026</p>
        </div>
      </footer>

      {/* Floating Real-time Socket.IO Support Chat Widget */}
      <ShopChatWidget />
    </div>
  );
}
