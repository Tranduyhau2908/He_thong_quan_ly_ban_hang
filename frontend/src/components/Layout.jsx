import { useState } from 'react';
import { NavLink, Outlet, useNavigate, Link } from 'react-router-dom';
import {
  LayoutDashboard,
  ShoppingCart,
  PlusCircle,
  Package,
  Tags,
  Users,
  Warehouse,
  ClipboardList,
  Truck,
  ShieldCheck,
  TicketPercent,
  LogOut,
  KeyRound,
  Menu,
  X,
  Store,
  MessageCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useStaffChat } from '../context/StaffChatContext';
import api, { getErrorMessage } from '../services/api';
import Modal from './Modal';

const NAV_GROUPS = [
  {
    label: 'Bán hàng',
    items: [
      { to: '/dashboard', label: 'Tổng quan doanh thu', shortLabel: 'Tổng quan', icon: LayoutDashboard, adminOnly: true },
      { to: '/orders/create', label: 'Tạo đơn tại quầy', shortLabel: 'Bán hàng', icon: PlusCircle },
      { to: '/orders', label: 'Quản lý đơn hàng', shortLabel: 'Đơn hàng', icon: ShoppingCart },
      { to: '/promotions', label: 'Khuyến mại', shortLabel: 'Khuyến mại', icon: TicketPercent, adminOnly: true },
      { to: '/customers', label: 'Khách hàng', shortLabel: 'Khách hàng', icon: Users },
      { to: '/chat', label: 'Chat khách hàng', shortLabel: 'Chat', icon: MessageCircle, showUnread: true },
    ],
  },
  {
    label: 'Hàng hóa & Kho',
    items: [
      { to: '/products', label: 'Sản phẩm', shortLabel: 'Sản phẩm', icon: Package },
      { to: '/categories', label: 'Danh mục', shortLabel: 'Danh mục', icon: Tags, adminOnly: true },
      { to: '/purchase-receipts', label: 'Nhập kho', shortLabel: 'Nhập kho', icon: ClipboardList },
      { to: '/inventory', label: 'Tồn kho & Lịch sử', shortLabel: 'Tồn kho', icon: Warehouse },
      { to: '/suppliers', label: 'Nhà cung cấp', shortLabel: 'Nhà cung cấp', icon: Truck, adminOnly: true },
    ],
  },
  {
    label: 'Hệ thống',
    items: [
      { to: '/users', label: 'Tài khoản nhân sự', shortLabel: 'Tài khoản', icon: ShieldCheck, adminOnly: true },
    ],
  },
];

export default function Layout() {
  const { user, isAdmin, isStaff, logout } = useAuth();
  const { totalUnread } = useStaffChat();
  const toast = useToast();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [mobileTopMenuOpen, setMobileTopMenuOpen] = useState(false);

  const [pwdOpen, setPwdOpen] = useState(false);
  const [pwdForm, setPwdForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [pwdSaving, setPwdSaving] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  const openChangePassword = () => {
    setPwdForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    setPwdOpen(true);
    setSidebarOpen(false);
    setMobileTopMenuOpen(false);
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (!pwdForm.currentPassword || !pwdForm.newPassword) {
      toast.error('Vui lòng nhập đầy đủ mật khẩu hiện tại và mật khẩu mới');
      return;
    }
    if (pwdForm.newPassword.length < 6) {
      toast.error('Mật khẩu mới phải có ít nhất 6 ký tự');
      return;
    }
    if (pwdForm.newPassword !== pwdForm.confirmPassword) {
      toast.error('Xác nhận mật khẩu mới không khớp');
      return;
    }

    setPwdSaving(true);
    try {
      await api.patch('/auth/change-password', {
        currentPassword: pwdForm.currentPassword,
        newPassword: pwdForm.newPassword,
      });
      toast.success('Đổi mật khẩu thành công');
      setPwdOpen(false);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Không thể đổi mật khẩu'));
    } finally {
      setPwdSaving(false);
    }
  };

  const visibleGroups = NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => !item.adminOnly || isAdmin),
  })).filter((group) => group.items.length > 0);

  const flatStaffItems = visibleGroups.flatMap((g) => g.items);

  const changePasswordModal = (
    <Modal
      open={pwdOpen}
      onClose={() => setPwdOpen(false)}
      title="Đổi mật khẩu cá nhân"
      subtitle={`Tài khoản: @${user?.username || ''}`}
      maxWidth="max-w-md"
    >
      <form onSubmit={handleChangePassword} className="space-y-4">
        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-700">
            Mật khẩu hiện tại <span className="text-red-500">*</span>
          </label>
          <input
            type="password"
            autoComplete="current-password"
            value={pwdForm.currentPassword}
            onChange={(e) => setPwdForm((f) => ({ ...f, currentPassword: e.target.value }))}
            className="input-base"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-700">
            Mật khẩu mới <span className="text-red-500">*</span>
          </label>
          <input
            type="password"
            autoComplete="new-password"
            value={pwdForm.newPassword}
            onChange={(e) => setPwdForm((f) => ({ ...f, newPassword: e.target.value }))}
            placeholder="Tối thiểu 6 ký tự"
            className="input-base"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-700">
            Nhập lại mật khẩu mới <span className="text-red-500">*</span>
          </label>
          <input
            type="password"
            autoComplete="new-password"
            value={pwdForm.confirmPassword}
            onChange={(e) => setPwdForm((f) => ({ ...f, confirmPassword: e.target.value }))}
            className="input-base"
          />
        </div>

        <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-3">
          <button type="button" onClick={() => setPwdOpen(false)} className="btn-secondary">
            Hủy
          </button>
          <button type="submit" disabled={pwdSaving} className="btn-primary">
            {pwdSaving ? 'Đang lưu...' : 'Cập nhật mật khẩu'}
          </button>
        </div>
      </form>
    </Modal>
  );

  // ==================== STAFF LAYOUT: HORIZONTAL TOP NAVBAR ====================
  if (isStaff) {
    return (
      <div data-role="STAFF" className="flex min-h-screen flex-col bg-canvas">
        <header className="sticky top-0 z-30 border-b border-white/10 bg-sidebar text-white shadow-sm">
          <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
            {/* Brand */}
            <Link to="/orders/create" className="flex shrink-0 items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-600 text-white">
                <Store className="h-5 w-5" />
              </div>
              <div className="leading-tight">
                <p className="text-sm font-semibold text-white">Hệ thống bán hàng</p>
                <p className="text-[11px] text-brand-200">Quầy bán hàng Nhân viên</p>
              </div>
            </Link>

            {/* Horizontal Navigation Menu (Desktop) */}
            <nav className="hidden items-center gap-1 lg:flex">
              {flatStaffItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/orders'}
                    className={({ isActive }) =>
                      `inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${isActive
                        ? 'bg-brand-600 text-white'
                        : 'text-slate-300 hover:bg-white/10 hover:text-white'
                      }`
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.shortLabel || item.label}</span>
                    {item.showUnread && totalUnread > 0 && (
                      <span className="flex h-5 min-w-[18px] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
                        {totalUnread > 9 ? '9+' : totalUnread}
                      </span>
                    )}
                  </NavLink>
                );
              })}
            </nav>

            {/* Right User Actions */}
            <div className="flex items-center gap-2">
              <div className="hidden items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 sm:flex">
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-700 text-[11px] font-semibold text-white">
                  {user?.fullName?.slice(0, 2).toUpperCase() || 'NV'}
                </div>
                <div className="leading-tight">
                  <p className="max-w-[120px] truncate text-xs font-medium text-white">
                    {user?.fullName}
                  </p>
                  <p className="text-[10px] text-brand-200">Nhân viên</p>
                </div>
              </div>

              <button
                type="button"
                onClick={openChangePassword}
                title="Đổi mật khẩu"
                className="hidden items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-2.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-white/10 hover:text-white md:inline-flex"
              >
                <KeyRound className="h-3.5 w-3.5" />
                <span>Đổi MK</span>
              </button>

              <button
                type="button"
                onClick={handleLogout}
                title="Đăng xuất"
                className="hidden items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-2.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-white/10 hover:text-white md:inline-flex"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Thoát</span>
              </button>

              <button
                type="button"
                onClick={() => setMobileTopMenuOpen((o) => !o)}
                className="rounded-lg border border-white/15 p-2 text-slate-200 hover:bg-white/10 lg:hidden"
                aria-label="Mở menu"
              >
                {mobileTopMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </button>
            </div>
          </div>

          {/* Mobile / Tablet Dropdown Menu */}
          {mobileTopMenuOpen && (
            <div className="border-t border-white/10 bg-sidebar px-4 py-3 lg:hidden">
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                {flatStaffItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.to === '/orders'}
                      onClick={() => setMobileTopMenuOpen(false)}
                      className={({ isActive }) =>
                        `flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${isActive
                          ? 'bg-brand-600 text-white'
                          : 'text-slate-300 hover:bg-white/10 hover:text-white'
                        }`
                      }
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="truncate">{item.shortLabel || item.label}</span>
                      {item.showUnread && totalUnread > 0 && (
                        <span className="ml-auto flex h-5 min-w-[18px] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
                          {totalUnread > 9 ? '9+' : totalUnread}
                        </span>
                      )}
                    </NavLink>
                  );
                })}
              </div>

              <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-3 md:hidden">
                <div className="text-xs text-slate-300">
                  <span className="font-semibold text-white">{user?.fullName}</span> (Nhân viên)
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={openChangePassword}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs text-slate-200"
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    Đổi MK
                  </button>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs text-slate-200"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Thoát
                  </button>
                </div>
              </div>
            </div>
          )}
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6">
          <Outlet />
        </main>

        {changePasswordModal}
      </div>
    );
  }

  // ==================== ADMIN LAYOUT: LEFT VERTICAL SIDEBAR ====================
  const renderNav = (onSelect) => (
    <div className="flex h-full flex-col bg-sidebar text-slate-200">
      <div className="flex h-16 items-center gap-3 border-b border-white/10 px-5">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-600 text-white">
          <Store className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-white">Hệ thống bán hàng</p>
          <p className="truncate text-xs text-brand-200/85">Không gian Quản trị</p>
        </div>
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {visibleGroups.map((group) => (
          <div key={group.label}>
            <p className="mb-1.5 px-3 text-xs font-medium text-slate-400">{group.label}</p>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/orders'}
                    onClick={onSelect}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${isActive
                        ? 'bg-brand-600 text-white'
                        : 'text-slate-300 hover:bg-white/10 hover:text-white'
                      }`
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                    {item.showUnread && totalUnread > 0 && (
                      <span className="ml-auto flex h-5 min-w-[20px] items-center justify-center rounded-full bg-red-500 px-1.5 text-[10px] font-bold text-white">
                        {totalUnread > 9 ? '9+' : totalUnread}
                      </span>
                    )}
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-white/10 p-4">
        <div className="mb-3 flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-900/90 text-xs font-semibold text-brand-100 ring-1 ring-brand-500/40">
            {user?.fullName?.slice(0, 2).toUpperCase() || 'AD'}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-white">{user?.fullName}</p>
            <p className="truncate text-xs text-slate-400">Quản trị viên</p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={openChangePassword}
            className="flex items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-2.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-white/10 hover:text-white"
          >
            <KeyRound className="h-3.5 w-3.5" />
            Đổi MK
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="flex items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-2.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-white/10 hover:text-white"
          >
            <LogOut className="h-3.5 w-3.5" />
            Đăng xuất
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div data-role="ADMIN" className="flex min-h-screen bg-canvas">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block">
        <div className="fixed inset-y-0 left-0 w-64">{renderNav(undefined)}</div>
      </aside>

      {/* Mobile / Tablet Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
            onClick={() => setSidebarOpen(false)}
          />
          <div className="relative z-10 w-64 max-w-[82vw]">
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="absolute right-3 top-4 rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"
              aria-label="Đóng menu"
            >
              <X className="h-5 w-5" />
            </button>
            {renderNav(() => setSidebarOpen(false))}
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 border-t-2 border-t-brand-600 bg-white/95 px-4 backdrop-blur-xs sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 lg:hidden"
              aria-label="Mở menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex flex-wrap items-center gap-2 text-sm text-slate-500">
              <span>
                Xin chào, <span className="font-semibold text-slate-900">{user?.fullName}</span>
              </span>
              <span className="inline-flex items-center rounded-full border border-brand-200 bg-brand-50 px-2.5 py-0.5 text-xs font-semibold text-brand-700">
                Quản trị viên
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Link to="/shop" className="btn-secondary py-1.5 text-xs">
              <Store className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Trang khách</span>
            </Link>
            <Link to="/orders/create" className="btn-primary py-1.5 text-xs sm:text-sm">
              <PlusCircle className="h-4 w-4" />
              <span>Tạo đơn mới</span>
            </Link>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6">
          <Outlet />
        </main>
      </div>

      {changePasswordModal}
    </div>
  );
}
