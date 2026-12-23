import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { Store, Lock, User, AlertCircle, ShoppingBag } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getErrorMessage } from '../services/api';

export default function LoginPage() {
  const { login, isAuthenticated, user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const toast = useToast();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isAuthenticated && user) {
      navigate(user.role === 'ADMIN' ? '/dashboard' : '/orders', { replace: true });
    }
  }, [isAuthenticated, user, navigate]);

  const expired = searchParams.get('expired') === '1';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!username.trim() || !password) {
      setErrorMsg('Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu');
      return;
    }

    setSubmitting(true);
    try {
      const loggedInUser = await login(username.trim(), password);
      toast.success(`Chào mừng ${loggedInUser.fullName} đăng nhập hệ thống`);
      navigate(loggedInUser.role === 'ADMIN' ? '/dashboard' : '/orders', { replace: true });
    } catch (err) {
      setErrorMsg(getErrorMessage(err, 'Tên đăng nhập hoặc mật khẩu không đúng'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-canvas">
      {/* Left Brand Panel */}
      <div className="hidden w-[44%] flex-col justify-between bg-sidebar p-10 text-white lg:flex">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-600">
            <Store className="h-5 w-5" />
          </div>
          <div>
            <p className="text-base font-semibold tracking-tight">Hệ thống bán hàng</p>
            <p className="text-xs text-emerald-300/80">Hệ thống quản lý bán lẻ tại quầy</p>
          </div>
        </div>

        <div className="max-w-md space-y-4">
          <h1 className="text-3xl font-bold leading-tight tracking-tight text-white">
            Bán hàng nhanh tại quầy, kiểm soát tồn kho chính xác từng giao dịch.
          </h1>
          <p className="text-sm leading-relaxed text-slate-300">
            Ghi nhận đơn hàng, trừ kho an toàn theo giao dịch, tự động hoàn kho khi hủy đơn và theo
            dõi doanh thu thực tế theo ngày dành riêng cho cửa hàng bán lẻ quy mô nhỏ.
          </p>
        </div>

        <p className="text-xs text-slate-400">
          © Hệ thống bán hàng — Phần mềm quản lý bán lẻ tại quầy
        </p>
      </div>

      {/* Right Login Form */}
      <div className="flex flex-1 items-center justify-center p-6">
        <div className="w-full max-w-md">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-600 text-white">
              <Store className="h-5 w-5" />
            </div>
            <div>
              <p className="text-base font-bold text-slate-900">Hệ thống bán hàng</p>
              <p className="text-xs text-slate-500">Quản lý bán lẻ & kho</p>
            </div>
          </div>

          <div className="card p-7">
            <h2 className="text-xl font-bold text-slate-900">Đăng nhập hệ thống</h2>
            <p className="mt-1 text-sm text-slate-500">
              Nhập tài khoản được cấp để bắt đầu ca làm việc.
            </p>

            {expired && !errorMsg && (
              <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <span>Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.</span>
              </div>
            )}

            {errorMsg && (
              <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                <span>{errorMsg}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700" htmlFor="username">
                  Tên đăng nhập
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    id="username"
                    type="text"
                    autoComplete="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Nhập tên đăng nhập"
                    className="input-base pl-9"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700" htmlFor="password">
                  Mật khẩu
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    id="password"
                    type="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Nhập mật khẩu"
                    className="input-base pl-9"
                  />
                </div>
              </div>

              <button type="submit" disabled={submitting} className="btn-primary w-full py-2.5">
                {submitting ? 'Đang xác thực...' : 'Đăng nhập'}
              </button>
            </form>

            <div className="mt-5 border-t border-slate-100 pt-4 text-center">
              <Link
                to="/shop"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-brand-700 hover:underline"
              >
                <ShoppingBag className="h-3.5 w-3.5" />
                Ghé trang cửa hàng mua sắm Online (Khách hàng)
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
