import { useState, useEffect, useCallback } from 'react';
import { Plus, Search, Pencil, Power, TicketPercent } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import { formatCurrency, formatDate, formatNumber, toInputDate } from '../utils/format';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';
import Pagination from '../components/Pagination';
import EmptyState from '../components/EmptyState';

function getDefaultDates() {
  const today = new Date();
  const nextMonth = new Date(today);
  nextMonth.setMonth(nextMonth.getMonth() + 1);
  return {
    startDate: toInputDate(today),
    endDate: toInputDate(nextMonth),
  };
}

export default function PromotionsPage() {
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    code: '',
    name: '',
    discountType: 'PERCENT',
    discountValue: '',
    minOrderAmount: '0',
    maxDiscountAmount: '',
    usageLimit: '',
    ...getDefaultDates(),
  });
  const [saving, setSaving] = useState(false);

  const [toggleTarget, setToggleTarget] = useState(null);
  const [toggling, setToggling] = useState(false);

  const fetchPromotions = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/promotions', {
        params: {
          page,
          limit: 10,
          search: search.trim() || undefined,
          isActive: statusFilter === '' ? undefined : statusFilter,
        },
      });
      setItems(res.data.data);
      setPagination(res.data.pagination);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Không thể tải danh sách khuyến mại'));
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter, toast]);

  useEffect(() => {
    fetchPromotions();
  }, [fetchPromotions]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      code: '',
      name: '',
      discountType: 'PERCENT',
      discountValue: '',
      minOrderAmount: '0',
      maxDiscountAmount: '',
      usageLimit: '',
      ...getDefaultDates(),
    });
    setModalOpen(true);
  };

  const openEdit = (promo) => {
    setEditing(promo);
    setForm({
      code: promo.code,
      name: promo.name,
      discountType: promo.discountType,
      discountValue: String(Number(promo.discountValue)),
      minOrderAmount: String(Number(promo.minOrderAmount || 0)),
      maxDiscountAmount:
        promo.maxDiscountAmount !== null && promo.maxDiscountAmount !== undefined
          ? String(Number(promo.maxDiscountAmount))
          : '',
      usageLimit:
        promo.usageLimit !== null && promo.usageLimit !== undefined
          ? String(promo.usageLimit)
          : '',
      startDate: toInputDate(new Date(promo.startDate)),
      endDate: toInputDate(new Date(promo.endDate)),
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.code.trim() || !form.name.trim() || !form.discountValue) {
      toast.error('Vui lòng nhập đầy đủ mã, tên chương trình và giá trị giảm');
      return;
    }

    const payload = {
      code: form.code.trim().toUpperCase(),
      name: form.name.trim(),
      discountType: form.discountType,
      discountValue: Number(form.discountValue),
      minOrderAmount: Number(form.minOrderAmount || 0),
      maxDiscountAmount:
        form.discountType === 'PERCENT' && form.maxDiscountAmount !== ''
          ? Number(form.maxDiscountAmount)
          : null,
      usageLimit: form.usageLimit !== '' ? Number(form.usageLimit) : null,
      startDate: `${form.startDate}T00:00:00`,
      endDate: `${form.endDate}T23:59:59`,
    };

    setSaving(true);
    try {
      if (editing) {
        await api.put(`/promotions/${editing.id}`, payload);
        toast.success('Cập nhật chương trình khuyến mại thành công');
      } else {
        await api.post('/promotions', payload);
        toast.success('Tạo chương trình khuyến mại mới thành công');
      }
      setModalOpen(false);
      fetchPromotions();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async () => {
    if (!toggleTarget) return;
    setToggling(true);
    try {
      await api.patch(`/promotions/${toggleTarget.id}/status`, {
        isActive: !toggleTarget.isActive,
      });
      toast.success(
        toggleTarget.isActive
          ? `Đã tạm ngưng mã "${toggleTarget.code}"`
          : `Đã bật lại mã "${toggleTarget.code}"`
      );
      setToggleTarget(null);
      fetchPromotions();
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
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Quản lý khuyến mại & mã giảm giá
          </h1>
        </div>
        <button type="button" onClick={openCreate} className="btn-primary">
          <Plus className="h-4 w-4" />
          Tạo mã khuyến mại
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
              placeholder="Tìm mã hoặc tên chương trình..."
              className="input-base pl-9"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="input-base w-auto min-w-[160px]"
          >
            <option value="">Tất cả trạng thái</option>
            <option value="true">Đang áp dụng</option>
            <option value="false">Tạm ngưng</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr>
                <th className="th-cell">Mã KM</th>
                <th className="th-cell">Chương trình</th>
                <th className="th-cell">Mức giảm</th>
                <th className="th-cell text-right">Đơn tối thiểu</th>
                <th className="th-cell">Hiệu lực</th>
                <th className="th-cell text-right">Lượt dùng</th>
                <th className="th-cell">Trạng thái</th>
                <th className="th-cell text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-sm text-slate-400">
                    Đang tải danh sách khuyến mại...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={8}>
                    <EmptyState
                      icon={TicketPercent}
                      title="Chưa có chương trình khuyến mại"
                      description="Tạo mã giảm giá đầu tiên để tăng đơn hàng tại quầy."
                    />
                  </td>
                </tr>
              ) : (
                items.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/70">
                    <td className="td-cell font-mono text-xs font-bold text-brand-700">
                      {p.code}
                    </td>
                    <td className="td-cell font-medium text-slate-900">{p.name}</td>
                    <td className="td-cell">
                      <span className="font-semibold text-slate-900 tabular-nums">
                        {p.discountType === 'PERCENT'
                          ? `${Number(p.discountValue)}%`
                          : formatCurrency(p.discountValue)}
                      </span>
                      {p.discountType === 'PERCENT' && p.maxDiscountAmount && (
                        <p className="text-[11px] text-slate-500">
                          Tối đa {formatCurrency(p.maxDiscountAmount)}
                        </p>
                      )}
                    </td>
                    <td className="td-cell text-right tabular-nums text-slate-600">
                      {formatCurrency(p.minOrderAmount)}
                    </td>
                    <td className="td-cell text-xs text-slate-600">
                      {formatDate(p.startDate)} – {formatDate(p.endDate)}
                    </td>
                    <td className="td-cell text-right font-mono text-xs tabular-nums text-slate-700">
                      {formatNumber(p.usedCount)} /{' '}
                      {p.usageLimit !== null ? formatNumber(p.usageLimit) : '∞'}
                    </td>
                    <td className="td-cell">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                          p.isActive
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                            : 'border-slate-200 bg-slate-100 text-slate-600'
                        }`}
                      >
                        {p.isActive ? 'Đang áp dụng' : 'Tạm ngưng'}
                      </span>
                    </td>
                    <td className="td-cell text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(p)}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                          title="Chỉnh sửa"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setToggleTarget(p)}
                          className={`rounded-lg p-1.5 ${
                            p.isActive
                              ? 'text-slate-500 hover:bg-amber-50 hover:text-amber-700'
                              : 'text-emerald-600 hover:bg-emerald-50 hover:text-emerald-800'
                          }`}
                          title={p.isActive ? 'Tạm ngưng' : 'Bật lại'}
                        >
                          <Power className="h-4 w-4" />
                        </button>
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

      {/* Create / Edit Promotion Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Chỉnh sửa mã ${editing.code}` : 'Tạo chương trình khuyến mại mới'}
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                Mã khuyến mại <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={form.code}
                onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))}
                placeholder="VD: GIAM15, TET2027"
                className="input-base font-mono uppercase"
                maxLength={30}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                Loại giảm giá <span className="text-red-500">*</span>
              </label>
              <select
                value={form.discountType}
                onChange={(e) => setForm((f) => ({ ...f, discountType: e.target.value }))}
                className="input-base"
              >
                <option value="PERCENT">Theo phần trăm (%)</option>
                <option value="FIXED">Giảm tiền cố định (VNĐ)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">
              Tên chương trình <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="VD: Khuyến mãi cuối tuần giảm 10%"
              className="input-base"
              maxLength={150}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                {form.discountType === 'PERCENT' ? 'Mức giảm (%)' : 'Số tiền giảm (VNĐ)'}{' '}
                <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                min="1"
                max={form.discountType === 'PERCENT' ? '100' : undefined}
                value={form.discountValue}
                onChange={(e) => setForm((f) => ({ ...f, discountValue: e.target.value }))}
                className="input-base tabular-nums"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                Đơn tối thiểu (VNĐ)
              </label>
              <input
                type="number"
                min="0"
                step="1000"
                value={form.minOrderAmount}
                onChange={(e) => setForm((f) => ({ ...f, minOrderAmount: e.target.value }))}
                className="input-base tabular-nums"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                {form.discountType === 'PERCENT' ? 'Giảm tối đa (VNĐ)' : 'Giới hạn lượt dùng'}
              </label>
              {form.discountType === 'PERCENT' ? (
                <input
                  type="number"
                  min="0"
                  step="1000"
                  value={form.maxDiscountAmount}
                  onChange={(e) => setForm((f) => ({ ...f, maxDiscountAmount: e.target.value }))}
                  placeholder="Để trống = không giới hạn"
                  className="input-base tabular-nums"
                />
              ) : (
                <input
                  type="number"
                  min="1"
                  value={form.usageLimit}
                  onChange={(e) => setForm((f) => ({ ...f, usageLimit: e.target.value }))}
                  placeholder="Để trống = không giới hạn"
                  className="input-base tabular-nums"
                />
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                Ngày bắt đầu <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                value={form.startDate}
                onChange={(e) => setForm((f) => ({ ...f, startDate: e.target.value }))}
                className="input-base"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                Ngày kết thúc <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                value={form.endDate}
                onChange={(e) => setForm((f) => ({ ...f, endDate: e.target.value }))}
                className="input-base"
              />
            </div>

            {form.discountType === 'PERCENT' && (
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  Giới hạn lượt dùng
                </label>
                <input
                  type="number"
                  min="1"
                  value={form.usageLimit}
                  onChange={(e) => setForm((f) => ({ ...f, usageLimit: e.target.value }))}
                  placeholder="Trống = không giới hạn"
                  className="input-base tabular-nums"
                />
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-3">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Hủy
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Đang lưu...' : editing ? 'Lưu thay đổi' : 'Tạo mã khuyến mại'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(toggleTarget)}
        onClose={() => setToggleTarget(null)}
        onConfirm={handleToggleStatus}
        title={toggleTarget?.isActive ? 'Tạm ngưng mã khuyến mại' : 'Bật lại mã khuyến mại'}
        message={
          toggleTarget?.isActive
            ? `Bạn muốn tạm ngưng áp dụng mã "${toggleTarget?.code}"?`
            : `Bạn muốn kích hoạt lại mã "${toggleTarget?.code}"?`
        }
        confirmLabel={toggleTarget?.isActive ? 'Tạm ngưng' : 'Bật lại'}
        variant={toggleTarget?.isActive ? 'danger' : 'primary'}
        loading={toggling}
      />
    </div>
  );
}
