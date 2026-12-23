import { useState, useEffect, useCallback, useMemo } from 'react';
import { Plus, Search, Eye, Trash2, ClipboardList } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import { formatCurrency, formatDateTime, formatNumber } from '../utils/format';
import Modal from '../components/Modal';
import Pagination from '../components/Pagination';
import EmptyState from '../components/EmptyState';

export default function PurchaseReceiptsPage() {
  const toast = useToast();

  const [receipts, setReceipts] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [suppliers, setSuppliers] = useState([]);
  const [activeProducts, setActiveProducts] = useState([]);

  const [search, setSearch] = useState('');
  const [supplierFilter, setSupplierFilter] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const [createOpen, setCreateOpen] = useState(false);
  const [supplierId, setSupplierId] = useState('');
  const [note, setNote] = useState('');
  const [rows, setRows] = useState([{ productId: '', quantity: 1, importPrice: '' }]);
  const [saving, setSaving] = useState(false);

  const [detailReceipt, setDetailReceipt] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const loadReferenceData = useCallback(async () => {
    try {
      const [supRes, prodRes] = await Promise.all([
        api.get('/suppliers', { params: { all: 'true' } }),
        api.get('/products', { params: { status: 'ACTIVE', limit: 100, sortBy: 'nameAsc' } }),
      ]);
      setSuppliers(supRes.data.data || []);
      setActiveProducts(prodRes.data.data || []);
    } catch {
      // handled on action
    }
  }, []);

  useEffect(() => {
    loadReferenceData();
  }, [loadReferenceData]);

  const fetchReceipts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/purchase-receipts', {
        params: {
          page,
          limit: 10,
          search: search.trim() || undefined,
          supplierId: supplierFilter || undefined,
        },
      });
      setReceipts(res.data.data);
      setPagination(res.data.pagination);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Không thể tải danh sách phiếu nhập kho'));
    } finally {
      setLoading(false);
    }
  }, [page, search, supplierFilter, toast]);

  useEffect(() => {
    fetchReceipts();
  }, [fetchReceipts]);

  const openCreateModal = () => {
    loadReferenceData();
    setSupplierId(suppliers[0]?.id ? String(suppliers[0].id) : '');
    setNote('');
    setRows([{ productId: '', quantity: 1, importPrice: '' }]);
    setCreateOpen(true);
  };

  const handleRowChange = (index, field, value) => {
    setRows((prev) =>
      prev.map((row, idx) => {
        if (idx !== index) return row;
        if (field === 'productId') {
          const prod = activeProducts.find((p) => String(p.id) === String(value));
          return {
            ...row,
            productId: value,
            importPrice: prod ? String(Number(prod.costPrice)) : row.importPrice,
          };
        }
        return { ...row, [field]: value };
      })
    );
  };

  const addRow = () => {
    setRows((prev) => [...prev, { productId: '', quantity: 1, importPrice: '' }]);
  };

  const removeRow = (index) => {
    setRows((prev) => (prev.length <= 1 ? prev : prev.filter((_, idx) => idx !== index)));
  };

  const draftTotal = useMemo(
    () =>
      rows.reduce((sum, r) => {
        const q = Number(r.quantity) || 0;
        const p = Number(r.importPrice) || 0;
        return sum + q * p;
      }, 0),
    [rows]
  );

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    if (!supplierId) {
      toast.error('Vui lòng chọn nhà cung cấp');
      return;
    }

    const items = [];
    for (let i = 0; i < rows.length; i += 1) {
      const r = rows[i];
      if (!r.productId) {
        toast.error(`Dòng #${i + 1}: Vui lòng chọn sản phẩm`);
        return;
      }
      const qty = Number(r.quantity);
      const price = Number(r.importPrice);
      if (!Number.isInteger(qty) || qty <= 0) {
        toast.error(`Dòng #${i + 1}: Số lượng nhập phải là số nguyên dương`);
        return;
      }
      if (Number.isNaN(price) || price < 0) {
        toast.error(`Dòng #${i + 1}: Giá nhập phải là số không âm`);
        return;
      }
      items.push({ productId: Number(r.productId), quantity: qty, importPrice: price });
    }

    setSaving(true);
    try {
      const res = await api.post('/purchase-receipts', {
        supplierId: Number(supplierId),
        note: note.trim() || null,
        items,
      });
      toast.success(`Đã lập phiếu nhập ${res.data.data.receiptCode} và cộng tồn kho`);
      setCreateOpen(false);
      fetchReceipts();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const openDetail = async (id) => {
    setDetailLoading(true);
    setDetailReceipt({ loading: true });
    try {
      const res = await api.get(`/purchase-receipts/${id}`);
      setDetailReceipt(res.data.data);
    } catch (err) {
      setDetailReceipt(null);
      toast.error(getErrorMessage(err, 'Không thể tải chi tiết phiếu nhập'));
    } finally {
      setDetailLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Phiếu nhập kho</h1>
        </div>
        <button type="button" onClick={openCreateModal} className="btn-primary">
          <Plus className="h-4 w-4" />
          Lập phiếu nhập kho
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
              placeholder="Tìm mã phiếu hoặc tên nhà cung cấp..."
              className="input-base pl-9"
            />
          </div>

          <select
            value={supplierFilter}
            onChange={(e) => {
              setSupplierFilter(e.target.value);
              setPage(1);
            }}
            className="input-base w-auto min-w-[200px]"
          >
            <option value="">Tất cả nhà cung cấp</option>
            {suppliers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr>
                <th className="th-cell">Mã phiếu</th>
                <th className="th-cell">Nhà cung cấp</th>
                <th className="th-cell">Người lập</th>
                <th className="th-cell">Ngày nhập</th>
                <th className="th-cell text-right">Số dòng SP</th>
                <th className="th-cell text-right">Tổng tiền nhập</th>
                <th className="th-cell text-right">Chi tiết</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-sm text-slate-400">
                    Đang tải danh sách phiếu nhập...
                  </td>
                </tr>
              ) : receipts.length === 0 ? (
                <tr>
                  <td colSpan={7}>
                    <EmptyState
                      icon={ClipboardList}
                      title="Chưa có phiếu nhập kho"
                      description="Lập phiếu nhập mới để bổ sung hàng hóa vào kho."
                    />
                  </td>
                </tr>
              ) : (
                receipts.map((rec) => (
                  <tr key={rec.id} className="hover:bg-slate-50/70">
                    <td className="td-cell font-mono text-xs font-semibold text-blue-700">
                      {rec.receiptCode}
                    </td>
                    <td className="td-cell font-medium text-slate-900">{rec.supplier?.name}</td>
                    <td className="td-cell text-slate-600">{rec.user?.fullName}</td>
                    <td className="td-cell text-xs text-slate-600">
                      {formatDateTime(rec.receiptDate)}
                    </td>
                    <td className="td-cell text-right tabular-nums">{rec._count?.details ?? 0}</td>
                    <td className="td-cell text-right font-semibold tabular-nums text-slate-900">
                      {formatCurrency(rec.totalAmount)}
                    </td>
                    <td className="td-cell text-right">
                      <button
                        type="button"
                        onClick={() => openDetail(rec.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Xem
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <Pagination pagination={pagination} onPageChange={setPage} />
      </div>

      {/* Create Purchase Receipt Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Lập phiếu nhập kho mới"
        subtitle="Chỉ cho phép nhập sản phẩm đang kinh doanh (ACTIVE). Sau khi lưu sẽ cộng tồn kho ngay lập tức."
        maxWidth="max-w-3xl"
      >
        <form onSubmit={handleCreateSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                Nhà cung cấp <span className="text-red-500">*</span>
              </label>
              <select
                value={supplierId}
                onChange={(e) => setSupplierId(e.target.value)}
                className="input-base"
              >
                <option value="">-- Chọn nhà cung cấp --</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">Ghi chú</label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="VD: Nhập bổ sung hàng bán cuối tuần"
                className="input-base"
                maxLength={255}
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-700">
                Danh sách sản phẩm nhập <span className="text-red-500">*</span>
              </label>
              <button
                type="button"
                onClick={addRow}
                className="inline-flex items-center gap-1 text-xs font-medium text-brand-700 hover:underline"
              >
                <Plus className="h-3.5 w-3.5" /> Thêm dòng sản phẩm
              </button>
            </div>

            <div className="space-y-2.5">
              {rows.map((row, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-1 gap-2 rounded-lg border border-slate-200 bg-slate-50/50 p-3 sm:grid-cols-12 sm:items-end"
                >
                  <div className="sm:col-span-5">
                    <label className="mb-1 block text-[11px] font-medium text-slate-500">
                      Sản phẩm (Đang bán)
                    </label>
                    <select
                      value={row.productId}
                      onChange={(e) => handleRowChange(idx, 'productId', e.target.value)}
                      className="input-base text-xs"
                    >
                      <option value="">-- Chọn sản phẩm --</option>
                      {activeProducts.map((p) => (
                        <option key={p.id} value={p.id}>
                          [{p.sku}] {p.name} (Tồn: {p.stockQuantity})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-[11px] font-medium text-slate-500">
                      Số lượng
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={row.quantity}
                      onChange={(e) => handleRowChange(idx, 'quantity', e.target.value)}
                      className="input-base text-xs tabular-nums"
                    />
                  </div>

                  <div className="sm:col-span-3">
                    <label className="mb-1 block text-[11px] font-medium text-slate-500">
                      Giá nhập (VNĐ)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="100"
                      value={row.importPrice}
                      onChange={(e) => handleRowChange(idx, 'importPrice', e.target.value)}
                      className="input-base text-xs tabular-nums"
                    />
                  </div>

                  <div className="flex items-center justify-between sm:col-span-2 sm:justify-end">
                    <span className="text-xs font-semibold text-slate-700 tabular-nums sm:hidden">
                      {formatCurrency((Number(row.quantity) || 0) * (Number(row.importPrice) || 0))}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeRow(idx)}
                      disabled={rows.length <= 1}
                      className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-30"
                      title="Xóa dòng"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-col justify-between gap-3 border-t border-slate-200 pt-4 sm:flex-row sm:items-center">
            <div>
              <p className="text-xs text-slate-500">Tổng giá trị phiếu nhập</p>
              <p className="text-xl font-bold text-brand-700 tabular-nums">
                {formatCurrency(draftTotal)}
              </p>
            </div>
            <div className="flex justify-end gap-2.5">
              <button type="button" onClick={() => setCreateOpen(false)} className="btn-secondary">
                Hủy
              </button>
              <button type="submit" disabled={saving} className="btn-primary">
                {saving ? 'Đang lưu phiếu...' : 'Lưu phiếu & Cộng kho'}
              </button>
            </div>
          </div>
        </form>
      </Modal>

      {/* Receipt Detail Modal */}
      <Modal
        open={Boolean(detailReceipt)}
        onClose={() => setDetailReceipt(null)}
        title={
          detailReceipt?.receiptCode
            ? `Chi tiết phiếu nhập ${detailReceipt.receiptCode}`
            : 'Chi tiết phiếu nhập'
        }
        maxWidth="max-w-2xl"
      >
        {detailLoading || detailReceipt?.loading ? (
          <p className="py-8 text-center text-sm text-slate-400">Đang tải chi tiết phiếu...</p>
        ) : (
          detailReceipt && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-3 rounded-lg bg-slate-50 p-3.5 text-xs sm:grid-cols-2">
                <div>
                  <span className="text-slate-500">Nhà cung cấp: </span>
                  <span className="font-semibold text-slate-900">
                    {detailReceipt.supplier?.name}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500">Người lập: </span>
                  <span className="font-semibold text-slate-900">
                    {detailReceipt.user?.fullName}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500">Thời gian nhập: </span>
                  <span className="font-medium text-slate-800">
                    {formatDateTime(detailReceipt.receiptDate)}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500">Ghi chú: </span>
                  <span className="text-slate-800">{detailReceipt.note || '—'}</span>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr>
                      <th className="th-cell">SKU</th>
                      <th className="th-cell">Sản phẩm</th>
                      <th className="th-cell text-right">SL nhập</th>
                      <th className="th-cell text-right">Đơn giá nhập</th>
                      <th className="th-cell text-right">Thành tiền</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(detailReceipt.details || []).map((d) => (
                      <tr key={d.id}>
                        <td className="td-cell font-mono text-xs text-slate-600">
                          {d.product?.sku}
                        </td>
                        <td className="td-cell font-medium text-slate-900">{d.product?.name}</td>
                        <td className="td-cell text-right font-semibold tabular-nums">
                          {formatNumber(d.quantity)} {d.product?.unit}
                        </td>
                        <td className="td-cell text-right tabular-nums">
                          {formatCurrency(d.importPrice)}
                        </td>
                        <td className="td-cell text-right font-semibold tabular-nums">
                          {formatCurrency(d.lineTotal)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-slate-50">
                      <td colSpan={4} className="px-4 py-3 text-right text-sm font-semibold">
                        Tổng cộng
                      </td>
                      <td className="px-4 py-3 text-right text-base font-bold text-brand-700 tabular-nums">
                        {formatCurrency(detailReceipt.totalAmount)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          )
        )}
      </Modal>
    </div>
  );
}
