import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search, Pencil, Trash2, History, Users } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatCurrency, formatDateTime } from '../utils/format';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';
import Pagination from '../components/Pagination';
import { OrderStatusBadge } from '../components/StatusBadge';
import EmptyState from '../components/EmptyState';

const EMPTY_FORM = {
  fullName: '',
  phone: '',
  email: '',
  address: '',
  note: '',
};

export default function CustomersPage() {
  const { isAdmin } = useAuth();
  const toast = useToast();

  const [customers, setCustomers] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const [deleting, setDeleting] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const [historyCustomer, setHistoryCustomer] = useState(null);
  const [historyOrders, setHistoryOrders] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const fetchCustomers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/customers', {
        params: { page, limit: 10, search: search.trim() || undefined },
      });
      setCustomers(res.data.data);
      setPagination(res.data.pagination);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Không thể tải danh sách khách hàng'));
    } finally {
      setLoading(false);
    }
  }, [page, search, toast]);

  useEffect(() => {
    fetchCustomers();
  }, [fetchCustomers]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (c) => {
    setEditing(c);
    setForm({
      fullName: c.fullName || '',
      phone: c.phone || '',
      email: c.email || '',
      address: c.address || '',
      note: c.note || '',
    });
    setModalOpen(true);
  };

  const openHistory = async (c) => {
    setHistoryCustomer(c);
    setHistoryOrders([]);
    setHistoryLoading(true);
    try {
      const res = await api.get(`/customers/${c.id}/orders`, { params: { limit: 50 } });
      setHistoryOrders(res.data.data || []);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Không thể tải lịch sử đơn hàng của khách'));
    } finally {
      setHistoryLoading(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.fullName.trim()) {
      toast.error('Vui lòng nhập họ tên khách hàng');
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        await api.put(`/customers/${editing.id}`, form);
        toast.success('Cập nhật thông tin khách hàng thành công');
      } else {
        await api.post('/customers', form);
        toast.success('Thêm khách hàng mới thành công');
      }
      setModalOpen(false);
      fetchCustomers();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setDeleteLoading(true);
    try {
      await api.delete(`/customers/${deleting.id}`);
      toast.success('Đã xóa khách hàng');
      setDeleting(null);
      fetchCustomers();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setDeleteLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Quản lý khách hàng</h1>
        </div>
        <button type="button" onClick={openCreate} className="btn-primary">
          <Plus className="h-4 w-4" />
          Thêm khách hàng
        </button>
      </div>

      <div className="card overflow-hidden">
        <div className="border-b border-slate-200 p-4">
          <div className="relative max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Tìm theo tên hoặc số điện thoại..."
              className="input-base pl-9"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr>
                <th className="th-cell">Họ và tên</th>
                <th className="th-cell">Số điện thoại</th>
                <th className="th-cell">Email</th>
                <th className="th-cell">Địa chỉ</th>
                <th className="th-cell text-right">Số đơn</th>
                <th className="th-cell text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-sm text-slate-400">
                    Đang tải danh sách khách hàng...
                  </td>
                </tr>
              ) : customers.length === 0 ? (
                <tr>
                  <td colSpan={6}>
                    <EmptyState
                      icon={Users}
                      title="Chưa tìm thấy khách hàng"
                      description="Thêm thông tin khách quen để chọn nhanh khi lập đơn hàng."
                    />
                  </td>
                </tr>
              ) : (
                customers.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70">
                    <td className="td-cell">
                      <p className="font-medium text-slate-900">{c.fullName}</p>
                      {c.note && <p className="text-xs text-slate-500">{c.note}</p>}
                    </td>
                    <td className="td-cell font-mono text-xs text-slate-700">{c.phone || '—'}</td>
                    <td className="td-cell text-slate-600">{c.email || '—'}</td>
                    <td className="td-cell max-w-xs truncate text-slate-600">{c.address || '—'}</td>
                    <td className="td-cell text-right font-medium tabular-nums">
                      {c._count?.orders ?? 0}
                    </td>
                    <td className="td-cell text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openHistory(c)}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-emerald-50 hover:text-brand-700"
                          title="Lịch sử đơn hàng"
                        >
                          <History className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(c)}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                          title="Chỉnh sửa"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => setDeleting(c)}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600"
                            title="Xóa khách hàng"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <Pagination pagination={pagination} onPageChange={setPage} />
      </div>

      {/* Add/Edit Customer Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Chỉnh sửa khách hàng' : 'Thêm khách hàng mới'}
      >
        <form onSubmit={handleSave} className="space-y-4">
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

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                Số điện thoại
              </label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                placeholder="VD: 0901234567"
                className="input-base font-mono"
                maxLength={20}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">Email</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                placeholder="khachhang@example.com"
                className="input-base"
                maxLength={100}
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">Địa chỉ</label>
            <input
              type="text"
              value={form.address}
              onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
              className="input-base"
              maxLength={255}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">Ghi chú</label>
            <textarea
              rows={2}
              value={form.note}
              onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))}
              className="input-base"
              maxLength={255}
            />
          </div>

          <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-3">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Hủy
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Đang lưu...' : editing ? 'Lưu thay đổi' : 'Thêm khách hàng'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Customer Order History Modal */}
      <Modal
        open={Boolean(historyCustomer)}
        onClose={() => setHistoryCustomer(null)}
        title={`Lịch sử đơn hàng — ${historyCustomer?.fullName || ''}`}
        subtitle={
          historyCustomer?.phone
            ? `SĐT: ${historyCustomer.phone}`
            : 'Danh sách đơn hàng gắn với khách hàng này'
        }
        maxWidth="max-w-2xl"
      >
        {historyLoading ? (
          <p className="py-8 text-center text-sm text-slate-400">Đang tải lịch sử đơn hàng...</p>
        ) : historyOrders.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500">
            Khách hàng này chưa có đơn hàng nào (trong phạm vi bạn có quyền xem).
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr>
                  <th className="th-cell">Mã đơn</th>
                  <th className="th-cell">Ngày lập</th>
                  <th className="th-cell">Người lập</th>
                  <th className="th-cell">Trạng thái</th>
                  <th className="th-cell text-right">Tổng tiền</th>
                </tr>
              </thead>
              <tbody>
                {historyOrders.map((ord) => (
                  <tr key={ord.id} className="hover:bg-slate-50">
                    <td className="td-cell font-mono text-xs font-semibold text-brand-700">
                      <Link
                        to={`/orders/${ord.id}`}
                        onClick={() => setHistoryCustomer(null)}
                        className="hover:underline"
                      >
                        {ord.orderCode}
                      </Link>
                    </td>
                    <td className="td-cell text-xs text-slate-600">{formatDateTime(ord.orderDate)}</td>
                    <td className="td-cell text-xs text-slate-600">{ord.user?.fullName}</td>
                    <td className="td-cell">
                      <OrderStatusBadge status={ord.status} />
                    </td>
                    <td className="td-cell text-right font-semibold tabular-nums">
                      {formatCurrency(ord.totalAmount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Modal>

      {/* Delete Customer Confirm (ADMIN only) */}
      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={handleDelete}
        title="Xóa khách hàng"
        message={`Bạn có chắc muốn xóa khách hàng "${deleting?.fullName}"?`}
        warningNote={
          deleting?._count?.orders > 0
            ? `Khách hàng này đã có ${deleting._count.orders} đơn hàng nên không thể xóa.`
            : 'Chỉ xóa được khách hàng chưa từng phát sinh đơn hàng.'
        }
        confirmLabel="Xóa khách hàng"
        variant="danger"
        loading={deleteLoading}
      />
    </div>
  );
}
