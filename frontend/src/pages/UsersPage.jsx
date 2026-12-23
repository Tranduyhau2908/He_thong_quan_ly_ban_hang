import { useState, useEffect, useCallback } from 'react';
import { Plus, Search, Pencil, KeyRound, Power, ShieldCheck } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatDateTime, formatCurrency } from '../utils/format';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';
import Pagination from '../components/Pagination';
import EmptyState from '../components/EmptyState';

export default function UsersPage() {
  const { user: currentUser } = useAuth();
  const toast = useToast();

  const [users, setUsers] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    username: '',
    password: '',
    fullName: '',
    role: 'STAFF',
    monthlyKpiTarget: '0',
    isActive: true,
  });
  const [saving, setSaving] = useState(false);

  const [resetTarget, setResetTarget] = useState(null);
  const [newPassword, setNewPassword] = useState('');
  const [resetting, setResetting] = useState(false);

  const [toggleTarget, setToggleTarget] = useState(null);
  const [toggling, setToggling] = useState(false);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/users', {
        params: {
          page,
          limit: 10,
          search: search.trim() || undefined,
          role: roleFilter || undefined,
        },
      });
      setUsers(res.data.data);
      setPagination(res.data.pagination);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Không thể tải danh sách tài khoản'));
    } finally {
      setLoading(false);
    }
  }, [page, search, roleFilter, toast]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      username: '',
      password: '',
      fullName: '',
      role: 'STAFF',
      monthlyKpiTarget: '5000000',
      isActive: true,
    });
    setModalOpen(true);
  };

  const openEdit = (u) => {
    setEditing(u);
    setForm({
      username: u.username,
      password: '',
      fullName: u.fullName,
      role: u.role,
      monthlyKpiTarget: String(Number(u.monthlyKpiTarget || 0)),
      isActive: u.isActive,
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.fullName.trim()) {
      toast.error('Vui lòng nhập họ tên nhân viên');
      return;
    }
    if (!editing && (!form.username.trim() || form.password.length < 6)) {
      toast.error('Vui lòng nhập tên đăng nhập và mật khẩu tối thiểu 6 ký tự');
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        await api.put(`/users/${editing.id}`, {
          fullName: form.fullName.trim(),
          role: form.role,
          monthlyKpiTarget: Number(form.monthlyKpiTarget || 0),
          isActive: form.isActive,
        });
        toast.success('Cập nhật tài khoản thành công');
      } else {
        await api.post('/users', {
          username: form.username.trim(),
          password: form.password,
          fullName: form.fullName.trim(),
          role: form.role,
          monthlyKpiTarget: Number(form.monthlyKpiTarget || 0),
          isActive: form.isActive,
        });
        toast.success('Tạo tài khoản mới thành công');
      }
      setModalOpen(false);
      fetchUsers();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      toast.error('Mật khẩu mới phải có ít nhất 6 ký tự');
      return;
    }

    setResetting(true);
    try {
      await api.patch(`/users/${resetTarget.id}/reset-password`, { newPassword });
      toast.success(`Đã đặt lại mật khẩu cho "${resetTarget.username}"`);
      setResetTarget(null);
      setNewPassword('');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setResetting(false);
    }
  };

  const handleToggleStatus = async () => {
    if (!toggleTarget) return;
    setToggling(true);
    try {
      await api.patch(`/users/${toggleTarget.id}/status`, {
        isActive: !toggleTarget.isActive,
      });
      toast.success(
        toggleTarget.isActive
          ? `Đã vô hiệu hóa tài khoản "${toggleTarget.username}"`
          : `Đã kích hoạt lại tài khoản "${toggleTarget.username}"`
      );
      setToggleTarget(null);
      fetchUsers();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setToggling(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Quản lý tài khoản</h1>
        </div>
        <button type="button" onClick={openCreate} className="btn-primary">
          <Plus className="h-4 w-4" />
          Tạo tài khoản
        </button>
      </div>

      <div className="card overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 p-4">
          <div className="relative min-w-[220px] flex-1 max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Tìm tên đăng nhập hoặc họ tên..."
              className="input-base pl-9"
            />
          </div>

          <select
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value);
              setPage(1);
            }}
            className="input-base w-auto min-w-[160px]"
          >
            <option value="">Tất cả vai trò</option>
            <option value="ADMIN">Quản trị viên (ADMIN)</option>
            <option value="STAFF">Nhân viên (STAFF)</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr>
                <th className="th-cell">Tên đăng nhập</th>
                <th className="th-cell">Họ và tên</th>
                <th className="th-cell">Vai trò</th>
                <th className="th-cell text-right">KPI doanh thu / tháng</th>
                <th className="th-cell">Trạng thái</th>
                <th className="th-cell">Ngày tạo</th>
                <th className="th-cell text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-sm text-slate-400">
                    Đang tải danh sách tài khoản...
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={7}>
                    <EmptyState icon={ShieldCheck} title="Không có tài khoản phù hợp" />
                  </td>
                </tr>
              ) : (
                users.map((u) => {
                  const isSelf = u.id === currentUser?.id;
                  return (
                    <tr key={u.id} className="hover:bg-slate-50/70">
                      <td className="td-cell font-mono text-xs font-semibold text-slate-800">
                        {u.username}
                        {isSelf && (
                          <span className="ml-2 rounded bg-brand-50 px-1.5 py-0.5 font-sans text-[10px] font-medium text-brand-700">
                            Bạn
                          </span>
                        )}
                      </td>
                      <td className="td-cell font-medium text-slate-900">{u.fullName}</td>
                      <td className="td-cell">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                            u.role === 'ADMIN'
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                              : 'border-slate-200 bg-slate-100 text-slate-700'
                          }`}
                        >
                          {u.role === 'ADMIN' ? 'Quản trị viên' : 'Nhân viên'}
                        </span>
                      </td>
                      <td className="td-cell text-right font-medium tabular-nums text-slate-800">
                        {Number(u.monthlyKpiTarget || 0) > 0
                          ? formatCurrency(u.monthlyKpiTarget)
                          : 'Chưa giao'}
                      </td>
                      <td className="td-cell">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                            u.isActive
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                              : 'border-red-200 bg-red-50 text-red-700'
                          }`}
                        >
                          {u.isActive ? 'Đang hoạt động' : 'Đã vô hiệu hóa'}
                        </span>
                      </td>
                      <td className="td-cell text-xs text-slate-600">
                        {formatDateTime(u.createdAt)}
                      </td>
                      <td className="td-cell text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(u)}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                            title="Sửa thông tin & vai trò"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setResetTarget(u);
                              setNewPassword('');
                            }}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-blue-50 hover:text-blue-700"
                            title="Đặt lại mật khẩu"
                          >
                            <KeyRound className="h-4 w-4" />
                          </button>
                          {!isSelf && (
                            <button
                              type="button"
                              onClick={() => setToggleTarget(u)}
                              className={`rounded-lg p-1.5 ${
                                u.isActive
                                  ? 'text-slate-500 hover:bg-red-50 hover:text-red-600'
                                  : 'text-emerald-600 hover:bg-emerald-50 hover:text-emerald-800'
                              }`}
                              title={u.isActive ? 'Vô hiệu hóa tài khoản' : 'Kích hoạt tài khoản'}
                            >
                              <Power className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <Pagination pagination={pagination} onPageChange={setPage} />
      </div>

      {/* Create / Edit User Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Chỉnh sửa tài khoản @${editing.username}` : 'Tạo tài khoản nhân sự mới'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          {!editing && (
            <>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  Tên đăng nhập <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={form.username}
                  onChange={(e) => setForm((f) => ({ ...f, username: e.target.value }))}
                  placeholder="VD: staff3"
                  className="input-base font-mono"
                  maxLength={50}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  Mật khẩu ban đầu <span className="text-red-500">*</span>
                </label>
                <input
                  type="password"
                  value={form.password}
                  onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                  placeholder="Tối thiểu 6 ký tự"
                  className="input-base"
                />
              </div>
            </>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">
              Họ và tên <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={form.fullName}
              onChange={(e) => setForm((f) => ({ ...f, fullName: e.target.value }))}
              className="input-base"
              maxLength={100}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">Vai trò</label>
            <select
              value={form.role}
              onChange={(e) => setForm((f) => ({ ...f, role: e.target.value }))}
              disabled={editing?.id === currentUser?.id}
              className="input-base"
            >
              <option value="STAFF">Nhân viên bán hàng (STAFF)</option>
              <option value="ADMIN">Quản trị viên (ADMIN)</option>
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">
              Chỉ tiêu KPI doanh thu tháng (VNĐ)
            </label>
            <input
              type="number"
              min="0"
              step="100000"
              value={form.monthlyKpiTarget}
              onChange={(e) => setForm((f) => ({ ...f, monthlyKpiTarget: e.target.value }))}
              placeholder="VD: 5000000"
              className="input-base tabular-nums"
            />
            <p className="mt-1 text-[11px] text-slate-500">
              Dùng để đo tiến độ đạt KPI của nhân viên trên báo cáo hiệu suất Sales.
            </p>
          </div>

          <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-3">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Hủy
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Đang lưu...' : editing ? 'Lưu thay đổi' : 'Tạo tài khoản'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Reset Password Modal */}
      <Modal
        open={Boolean(resetTarget)}
        onClose={() => setResetTarget(null)}
        title={`Đặt lại mật khẩu — @${resetTarget?.username || ''}`}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleResetPassword} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">
              Mật khẩu mới <span className="text-red-500">*</span>
            </label>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Tối thiểu 6 ký tự"
              className="input-base"
            />
          </div>
          <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-3">
            <button type="button" onClick={() => setResetTarget(null)} className="btn-secondary">
              Hủy
            </button>
            <button type="submit" disabled={resetting} className="btn-primary">
              {resetting ? 'Đang cập nhật...' : 'Đặt lại mật khẩu'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Toggle Status Confirm */}
      <ConfirmDialog
        open={Boolean(toggleTarget)}
        onClose={() => setToggleTarget(null)}
        onConfirm={handleToggleStatus}
        title={toggleTarget?.isActive ? 'Vô hiệu hóa tài khoản' : 'Kích hoạt lại tài khoản'}
        message={
          toggleTarget?.isActive
            ? `Bạn muốn vô hiệu hóa tài khoản "${toggleTarget?.username}" (${toggleTarget?.fullName})?`
            : `Bạn muốn mở khóa lại tài khoản "${toggleTarget?.username}" (${toggleTarget?.fullName})?`
        }
        warningNote={
          toggleTarget?.isActive
            ? 'Tài khoản bị vô hiệu hóa sẽ không thể đăng nhập và mọi token hiện hành sẽ lập tức bị từ chối.'
            : 'Người dùng có thể đăng nhập lại ngay sau khi kích hoạt.'
        }
        confirmLabel={toggleTarget?.isActive ? 'Vô hiệu hóa' : 'Kích hoạt'}
        variant={toggleTarget?.isActive ? 'danger' : 'primary'}
        loading={toggling}
      />
    </div>
  );
}
