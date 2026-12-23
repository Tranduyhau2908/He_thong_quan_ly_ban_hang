import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Search,
  Warehouse,
  History,
  ClipboardList,
  SlidersHorizontal,
  Download,
} from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatDateTime, formatNumber, formatCurrency, toInputDate } from '../utils/format';
import { exportToExcelCsv } from '../utils/exportCsv';
import Modal from '../components/Modal';
import Pagination from '../components/Pagination';
import { ProductStatusBadge, StockTypeBadge } from '../components/StatusBadge';
import EmptyState from '../components/EmptyState';

const ADJUST_REASON_PRESETS = [
  'Kiểm kê định kỳ phát hiện chênh lệch',
  'Hàng hư hỏng / bể vỡ tại cửa hàng',
  'Hàng hết hạn sử dụng cần hủy bỏ',
  'Hàng kiểm kê thừa so với sổ sách',
];

export default function InventoryPage() {
  const { isAdmin } = useAuth();
  const toast = useToast();
  const [activeTab, setActiveTab] = useState('stock');

  // Current stock state
  const [stockItems, setStockItems] = useState([]);
  const [stockPagination, setStockPagination] = useState(null);
  const [stockSearch, setStockSearch] = useState('');
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [stockPage, setStockPage] = useState(1);
  const [stockLoading, setStockLoading] = useState(true);

  // Stock transaction history state
  const [productsForFilter, setProductsForFilter] = useState([]);
  const [txItems, setTxItems] = useState([]);
  const [txPagination, setTxPagination] = useState(null);
  const [txFilters, setTxFilters] = useState({
    productId: '',
    transactionType: '',
    fromDate: '',
    toDate: '',
  });
  const [txPage, setTxPage] = useState(1);
  const [txLoading, setTxLoading] = useState(true);

  // Stock adjustment modal state (ADMIN only)
  const [adjustOpen, setAdjustOpen] = useState(false);
  const [adjustForm, setAdjustForm] = useState({
    productId: '',
    actualQuantity: '',
    reason: '',
  });
  const [adjustSaving, setAdjustSaving] = useState(false);
  const [exporting, setExporting] = useState(false);

  const loadProductsDropdown = useCallback(() => {
    api
      .get('/products', { params: { limit: 200, sortBy: 'nameAsc' } })
      .then((res) => setProductsForFilter(res.data.data || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadProductsDropdown();
  }, [loadProductsDropdown]);

  const fetchStock = useCallback(async () => {
    setStockLoading(true);
    try {
      const res = await api.get('/products', {
        params: {
          page: stockPage,
          limit: 12,
          search: stockSearch.trim() || undefined,
          lowStock: lowStockOnly ? 'true' : undefined,
          sortBy: 'stockAsc',
        },
      });
      setStockItems(res.data.data);
      setStockPagination(res.data.pagination);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Không thể tải danh sách tồn kho'));
    } finally {
      setStockLoading(false);
    }
  }, [stockPage, stockSearch, lowStockOnly, toast]);

  const fetchTransactions = useCallback(async () => {
    setTxLoading(true);
    try {
      const res = await api.get('/stock-transactions', {
        params: {
          page: txPage,
          limit: 15,
          productId: txFilters.productId || undefined,
          transactionType: txFilters.transactionType || undefined,
          fromDate: txFilters.fromDate || undefined,
          toDate: txFilters.toDate || undefined,
        },
      });
      setTxItems(res.data.data);
      setTxPagination(res.data.pagination);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Không thể tải lịch sử biến động kho'));
    } finally {
      setTxLoading(false);
    }
  }, [txPage, txFilters, toast]);

  useEffect(() => {
    if (activeTab === 'stock') fetchStock();
  }, [activeTab, fetchStock]);

  useEffect(() => {
    if (activeTab === 'history') fetchTransactions();
  }, [activeTab, fetchTransactions]);

  const openAdjustModal = (product = null) => {
    loadProductsDropdown();
    setAdjustForm({
      productId: product ? String(product.id) : '',
      actualQuantity: product ? String(product.stockQuantity) : '',
      reason: '',
    });
    setAdjustOpen(true);
  };

  const selectedAdjustProduct = productsForFilter.find(
    (p) => String(p.id) === String(adjustForm.productId)
  );
  const parsedActual =
    adjustForm.actualQuantity === '' ? null : Number(adjustForm.actualQuantity);
  const adjustDiff =
    selectedAdjustProduct && parsedActual !== null && Number.isInteger(parsedActual)
      ? parsedActual - selectedAdjustProduct.stockQuantity
      : null;

  const handleAdjustSubmit = async (e) => {
    e.preventDefault();
    if (!adjustForm.productId) {
      toast.error('Vui lòng chọn sản phẩm cần kiểm kê');
      return;
    }
    if (
      adjustForm.actualQuantity === '' ||
      !Number.isInteger(Number(adjustForm.actualQuantity)) ||
      Number(adjustForm.actualQuantity) < 0
    ) {
      toast.error('Số lượng tồn thực tế phải là số nguyên >= 0');
      return;
    }
    if (!adjustForm.reason.trim() || adjustForm.reason.trim().length < 3) {
      toast.error('Vui lòng nhập lý do điều chỉnh (tối thiểu 3 ký tự)');
      return;
    }

    setAdjustSaving(true);
    try {
      const res = await api.post('/stock-transactions/adjust', {
        productId: Number(adjustForm.productId),
        actualQuantity: Number(adjustForm.actualQuantity),
        reason: adjustForm.reason.trim(),
      });
      toast.success(res.data.message || 'Đã kiểm kê điều chỉnh tồn kho');
      setAdjustOpen(false);
      loadProductsDropdown();
      fetchStock();
      if (activeTab === 'history') fetchTransactions();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setAdjustSaving(false);
    }
  };

  const handleExportStock = async () => {
    setExporting(true);
    try {
      const res = await api.get('/products', {
        params: {
          page: 1,
          limit: 1000,
          search: stockSearch.trim() || undefined,
          lowStock: lowStockOnly ? 'true' : undefined,
          sortBy: 'stockAsc',
        },
      });
      const rows = (res.data.data || []).map((p) => [
        p.sku,
        p.name,
        p.category?.name || '',
        p.unit,
        Number(p.costPrice),
        Number(p.salePrice),
        p.stockQuantity,
        p.status === 'ACTIVE' ? 'Đang bán' : 'Ngừng kinh doanh',
      ]);
      exportToExcelCsv(
        `ton-kho-hien-tai_${toInputDate()}.csv`,
        ['SKU', 'Tên sản phẩm', 'Danh mục', 'ĐVT', 'Giá vốn (VNĐ)', 'Giá bán (VNĐ)', 'Tồn kho', 'Trạng thái'],
        rows
      );
      toast.success(`Đã xuất ${rows.length} dòng tồn kho ra Excel (.csv)`);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Không thể xuất danh sách tồn kho'));
    } finally {
      setExporting(false);
    }
  };

  const handleExportHistory = async () => {
    setExporting(true);
    try {
      const res = await api.get('/stock-transactions', {
        params: {
          page: 1,
          limit: 1000,
          productId: txFilters.productId || undefined,
          transactionType: txFilters.transactionType || undefined,
          fromDate: txFilters.fromDate || undefined,
          toDate: txFilters.toDate || undefined,
        },
      });
      const rows = (res.data.data || []).map((tx) => [
        formatDateTime(tx.createdAt),
        tx.product?.sku || '',
        tx.product?.name || '',
        tx.transactionType,
        tx.quantityChange,
        tx.quantityAfter,
        tx.order?.orderCode || tx.receipt?.receiptCode || '',
        tx.reason || '',
        tx.user?.fullName || '',
      ]);
      exportToExcelCsv(
        `lich-su-kho_${toInputDate()}.csv`,
        ['Thời gian', 'SKU', 'Tên sản phẩm', 'Loại GD', 'Thay đổi', 'Tồn sau GD', 'Mã chứng từ', 'Lý do', 'Người thực hiện'],
        rows
      );
      toast.success(`Đã xuất ${rows.length} dòng lịch sử kho ra Excel (.csv)`);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Không thể xuất lịch sử biến động kho'));
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Tồn kho & Lịch sử biến động
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isAdmin && (
            <button
              type="button"
              onClick={() => openAdjustModal(null)}
              className="btn-secondary"
            >
              <SlidersHorizontal className="h-4 w-4" />
              Kiểm kê / Điều chỉnh
            </button>
          )}
          <Link to="/purchase-receipts" className="btn-primary">
            <ClipboardList className="h-4 w-4" />
            Lập phiếu nhập kho
          </Link>
        </div>
      </div>

      {/* Tabs + Export */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
          <button
            type="button"
            onClick={() => setActiveTab('stock')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
              activeTab === 'stock'
                ? 'bg-brand-600 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Warehouse className="h-4 w-4" />
            Tồn kho hiện tại
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('history')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
              activeTab === 'history'
                ? 'bg-brand-600 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <History className="h-4 w-4" />
            Lịch sử biến động kho
          </button>
        </div>

        <button
          type="button"
          onClick={activeTab === 'stock' ? handleExportStock : handleExportHistory}
          disabled={exporting}
          className="btn-secondary text-xs"
        >
          <Download className="h-4 w-4" />
          {exporting
            ? 'Đang xuất...'
            : activeTab === 'stock'
            ? 'Xuất Excel tồn kho'
            : 'Xuất Excel lịch sử kho'}
        </button>
      </div>

      {activeTab === 'stock' ? (
        <div className="card overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4">
            <div className="relative min-w-[220px] flex-1 max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={stockSearch}
                onChange={(e) => {
                  setStockSearch(e.target.value);
                  setStockPage(1);
                }}
                placeholder="Tìm theo SKU hoặc tên sản phẩm..."
                className="input-base pl-9"
              />
            </div>

            <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={lowStockOnly}
                onChange={(e) => {
                  setLowStockOnly(e.target.checked);
                  setStockPage(1);
                }}
                className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
              />
              Chỉ hiện sản phẩm sắp hết hàng (tồn ≤ 10)
            </label>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr>
                  <th className="th-cell">SKU</th>
                  <th className="th-cell">Sản phẩm</th>
                  <th className="th-cell">Danh mục</th>
                  <th className="th-cell">ĐVT</th>
                  <th className="th-cell text-right">Giá vốn</th>
                  <th className="th-cell text-right">Tồn kho hiện tại</th>
                  <th className="th-cell">Trạng thái</th>
                  <th className="th-cell text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {stockLoading ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-10 text-center text-sm text-slate-400">
                      Đang tải tồn kho...
                    </td>
                  </tr>
                ) : stockItems.length === 0 ? (
                  <tr>
                    <td colSpan={8}>
                      <EmptyState
                        icon={Warehouse}
                        title="Không có sản phẩm phù hợp"
                        description="Thử tắt bộ lọc sắp hết hàng hoặc đổi từ khóa tìm kiếm."
                      />
                    </td>
                  </tr>
                ) : (
                  stockItems.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/70">
                      <td className="td-cell font-mono text-xs text-slate-600">{p.sku}</td>
                      <td className="td-cell font-medium text-slate-900">{p.name}</td>
                      <td className="td-cell text-slate-600">{p.category?.name}</td>
                      <td className="td-cell text-slate-600">{p.unit}</td>
                      <td className="td-cell text-right tabular-nums text-slate-600">
                        {formatCurrency(p.costPrice)}
                      </td>
                      <td className="td-cell text-right tabular-nums">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold ${
                            p.stockQuantity === 0
                              ? 'bg-red-50 text-red-700'
                              : p.stockQuantity <= 10
                              ? 'bg-amber-50 text-amber-800'
                              : 'bg-emerald-50 text-emerald-800'
                          }`}
                        >
                          {formatNumber(p.stockQuantity)}
                        </span>
                      </td>
                      <td className="td-cell">
                        <ProductStatusBadge status={p.status} />
                      </td>
                      <td className="td-cell text-right">
                        <div className="inline-flex items-center gap-3">
                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => openAdjustModal(p)}
                              className="text-xs font-medium text-indigo-700 hover:underline"
                            >
                              Kiểm kê
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setTxFilters((f) => ({ ...f, productId: String(p.id) }));
                              setTxPage(1);
                              setActiveTab('history');
                            }}
                            className="text-xs font-medium text-brand-700 hover:underline"
                          >
                            Thẻ kho
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <Pagination pagination={stockPagination} onPageChange={setStockPage} />
        </div>
      ) : (
        <div className="card overflow-hidden">
          <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 p-4">
            <select
              value={txFilters.transactionType}
              onChange={(e) => {
                setTxFilters((f) => ({ ...f, transactionType: e.target.value }));
                setTxPage(1);
              }}
              className="input-base w-auto min-w-[200px]"
            >
              <option value="">Tất cả loại biến động</option>
              <option value="IMPORT">Nhập kho (IMPORT)</option>
              <option value="SALE">Xuất bán (SALE)</option>
              <option value="CANCEL_RETURN">Hoàn kho hủy đơn (CANCEL_RETURN)</option>
              <option value="ADJUSTMENT">Kiểm kê / Điều chỉnh (ADJUSTMENT)</option>
            </select>

            <select
              value={txFilters.productId}
              onChange={(e) => {
                setTxFilters((f) => ({ ...f, productId: e.target.value }));
                setTxPage(1);
              }}
              className="input-base w-auto min-w-[220px]"
            >
              <option value="">Tất cả sản phẩm</option>
              {productsForFilter.map((p) => (
                <option key={p.id} value={p.id}>
                  [{p.sku}] {p.name}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-2 text-xs text-slate-500">
              <input
                type="date"
                value={txFilters.fromDate}
                onChange={(e) => {
                  setTxFilters((f) => ({ ...f, fromDate: e.target.value }));
                  setTxPage(1);
                }}
                className="input-base w-auto py-1.5 text-xs"
              />
              <span>đến</span>
              <input
                type="date"
                value={txFilters.toDate}
                onChange={(e) => {
                  setTxFilters((f) => ({ ...f, toDate: e.target.value }));
                  setTxPage(1);
                }}
                className="input-base w-auto py-1.5 text-xs"
              />
            </div>

            {(txFilters.productId ||
              txFilters.transactionType ||
              txFilters.fromDate ||
              txFilters.toDate) && (
              <button
                type="button"
                onClick={() => {
                  setTxFilters({ productId: '', transactionType: '', fromDate: '', toDate: '' });
                  setTxPage(1);
                }}
                className="btn-secondary py-1.5 text-xs"
              >
                Xóa lọc
              </button>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr>
                  <th className="th-cell">Thời gian</th>
                  <th className="th-cell">Sản phẩm</th>
                  <th className="th-cell">Loại giao dịch</th>
                  <th className="th-cell text-right">Thay đổi</th>
                  <th className="th-cell text-right">Tồn sau GD</th>
                  <th className="th-cell">Chứng từ / Lý do</th>
                  <th className="th-cell">Người thực hiện</th>
                </tr>
              </thead>
              <tbody>
                {txLoading ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-sm text-slate-400">
                      Đang tải lịch sử biến động kho...
                    </td>
                  </tr>
                ) : txItems.length === 0 ? (
                  <tr>
                    <td colSpan={7}>
                      <EmptyState
                        icon={History}
                        title="Chưa có biến động kho"
                        description="Mọi giao dịch nhập hàng, xác nhận đơn, hủy đơn và kiểm kê sẽ được ghi nhận tự động tại đây."
                      />
                    </td>
                  </tr>
                ) : (
                  txItems.map((tx) => (
                    <tr key={tx.id} className="hover:bg-slate-50/70">
                      <td className="td-cell text-xs text-slate-600">
                        {formatDateTime(tx.createdAt)}
                      </td>
                      <td className="td-cell">
                        <p className="font-medium text-slate-900">{tx.product?.name}</p>
                        <p className="font-mono text-xs text-slate-500">{tx.product?.sku}</p>
                      </td>
                      <td className="td-cell">
                        <StockTypeBadge type={tx.transactionType} />
                      </td>
                      <td className="td-cell text-right font-mono text-sm font-bold tabular-nums">
                        <span
                          className={
                            tx.quantityChange > 0 ? 'text-emerald-700' : 'text-red-600'
                          }
                        >
                          {tx.quantityChange > 0
                            ? `+${formatNumber(tx.quantityChange)}`
                            : formatNumber(tx.quantityChange)}
                        </span>
                      </td>
                      <td className="td-cell text-right font-semibold tabular-nums text-slate-900">
                        {formatNumber(tx.quantityAfter)}
                      </td>
                      <td className="td-cell text-xs text-slate-600">
                        {tx.order ? (
                          <Link
                            to={`/orders/${tx.order.id}`}
                            className="font-mono font-semibold text-brand-700 hover:underline"
                          >
                            {tx.order.orderCode}
                          </Link>
                        ) : tx.receipt ? (
                          <span className="font-mono font-semibold text-blue-700">
                            {tx.receipt.receiptCode}
                          </span>
                        ) : null}
                        {tx.reason && <p className="mt-0.5 text-slate-500">{tx.reason}</p>}
                      </td>
                      <td className="td-cell text-xs text-slate-600">{tx.user?.fullName}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <Pagination pagination={txPagination} onPageChange={setTxPage} />
        </div>
      )}

      {/* Stock Adjustment Modal (ADMIN only) */}
      <Modal
        open={adjustOpen}
        onClose={() => setAdjustOpen(false)}
        title="Kiểm kê & điều chỉnh tồn kho"
        subtitle="Chỉ Quản trị viên được phép điều chỉnh tồn thực tế. Mọi điều chỉnh đều bắt buộc có lý do và lưu vào thẻ kho (ADJUSTMENT)."
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleAdjustSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">
              Sản phẩm cần kiểm kê <span className="text-red-500">*</span>
            </label>
            <select
              value={adjustForm.productId}
              onChange={(e) => {
                const prod = productsForFilter.find((p) => String(p.id) === e.target.value);
                setAdjustForm((f) => ({
                  ...f,
                  productId: e.target.value,
                  actualQuantity: prod ? String(prod.stockQuantity) : '',
                }));
              }}
              className="input-base"
            >
              <option value="">-- Chọn sản phẩm --</option>
              {productsForFilter.map((p) => (
                <option key={p.id} value={p.id}>
                  [{p.sku}] {p.name} (Hệ thống: {p.stockQuantity} {p.unit})
                </option>
              ))}
            </select>
          </div>

          {selectedAdjustProduct && (
            <div className="grid grid-cols-3 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-center">
              <div>
                <p className="text-[11px] text-slate-500">Tồn hệ thống</p>
                <p className="mt-1 text-lg font-bold text-slate-900 tabular-nums">
                  {formatNumber(selectedAdjustProduct.stockQuantity)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">Tồn thực tế</p>
                <p className="mt-1 text-lg font-bold text-brand-700 tabular-nums">
                  {parsedActual !== null && !Number.isNaN(parsedActual)
                    ? formatNumber(parsedActual)
                    : '—'}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">Chênh lệch</p>
                <p
                  className={`mt-1 text-lg font-bold tabular-nums ${
                    adjustDiff === null || adjustDiff === 0
                      ? 'text-slate-400'
                      : adjustDiff > 0
                      ? 'text-emerald-700'
                      : 'text-red-600'
                  }`}
                >
                  {adjustDiff === null
                    ? '—'
                    : adjustDiff > 0
                    ? `+${formatNumber(adjustDiff)}`
                    : formatNumber(adjustDiff)}
                </p>
              </div>
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">
              Số lượng tồn thực tế kiểm đếm ({selectedAdjustProduct?.unit || 'ĐVT'}){' '}
              <span className="text-red-500">*</span>
            </label>
            <input
              type="number"
              min="0"
              step="1"
              value={adjustForm.actualQuantity}
              onChange={(e) => setAdjustForm((f) => ({ ...f, actualQuantity: e.target.value }))}
              placeholder="Nhập số nguyên >= 0"
              className="input-base tabular-nums"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">
              Lý do điều chỉnh <span className="text-red-500">*</span>
            </label>
            <textarea
              rows={2}
              value={adjustForm.reason}
              onChange={(e) => setAdjustForm((f) => ({ ...f, reason: e.target.value }))}
              placeholder="VD: Vỡ 2 chai khi sắp xếp kệ hàng"
              className="input-base"
              maxLength={255}
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {ADJUST_REASON_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setAdjustForm((f) => ({ ...f, reason: preset }))}
                  className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] text-slate-600 hover:bg-slate-100"
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-3">
            <button type="button" onClick={() => setAdjustOpen(false)} className="btn-secondary">
              Hủy
            </button>
            <button
              type="submit"
              disabled={adjustSaving || adjustDiff === 0}
              className="btn-primary"
            >
              {adjustSaving ? 'Đang ghi nhận...' : 'Lưu điều chỉnh kho'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
