import { useState, useEffect, useCallback, useRef } from 'react';
import { Plus, Search, Pencil, Power, Package, Upload, X, Image as ImageIcon } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatCurrency, formatNumber } from '../utils/format';
import { resolveImageUrl } from '../utils/image';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';
import Pagination from '../components/Pagination';
import { ProductStatusBadge } from '../components/StatusBadge';
import EmptyState from '../components/EmptyState';
import ShopProductVisual from '../components/ShopProductVisual';

const EMPTY_FORM = {
  sku: '',
  name: '',
  categoryId: '',
  unit: '',
  costPrice: '',
  salePrice: '',
  imageUrl: '',
};

export default function ProductsPage() {
  const { isAdmin } = useAuth();
  const toast = useToast();

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [filters, setFilters] = useState({ search: '', categoryId: '', status: '' });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);
  const fileInputRef = useRef(null);

  const [statusTarget, setStatusTarget] = useState(null);
  const [statusLoading, setStatusLoading] = useState(false);

  useEffect(() => {
    api
      .get('/categories', { params: { all: 'true' } })
      .then((res) => setCategories(res.data.data || []))
      .catch(() => {});
  }, []);

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/products', {
        params: {
          page,
          limit: 10,
          search: filters.search.trim() || undefined,
          categoryId: filters.categoryId || undefined,
          status: filters.status || undefined,
        },
      });
      setProducts(res.data.data);
      setPagination(res.data.pagination);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Không thể tải danh sách sản phẩm'));
    } finally {
      setLoading(false);
    }
  }, [page, filters, toast]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...EMPTY_FORM, categoryId: categories[0]?.id ? String(categories[0].id) : '' });
    setModalOpen(true);
  };

  const openEdit = (p) => {
    setEditing(p);
    setForm({
      sku: p.sku,
      name: p.name,
      categoryId: String(p.categoryId),
      unit: p.unit,
      costPrice: String(Number(p.costPrice)),
      salePrice: String(Number(p.salePrice)),
      imageUrl: p.imageUrl || '',
    });
    setModalOpen(true);
  };

  const handleImageFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('image', file);

    setUploadingImg(true);
    try {
      const res = await api.post('/products/upload-image', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setForm((f) => ({ ...f, imageUrl: res.data.data.imageUrl }));
      toast.success('Đã tải ảnh sản phẩm lên thành công');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Không thể tải ảnh lên'));
    } finally {
      setUploadingImg(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.sku.trim() || !form.name.trim() || !form.categoryId || !form.unit.trim()) {
      toast.error('Vui lòng nhập đầy đủ SKU, tên sản phẩm, danh mục và đơn vị tính');
      return;
    }

    const payload = {
      sku: form.sku.trim(),
      name: form.name.trim(),
      categoryId: Number(form.categoryId),
      unit: form.unit.trim(),
      costPrice: Number(form.costPrice),
      salePrice: Number(form.salePrice),
      imageUrl: form.imageUrl.trim() || null,
    };

    if (Number.isNaN(payload.costPrice) || payload.costPrice < 0) {
      toast.error('Giá nhập phải là số không âm');
      return;
    }
    if (Number.isNaN(payload.salePrice) || payload.salePrice < 0) {
      toast.error('Giá bán phải là số không âm');
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        await api.put(`/products/${editing.id}`, payload);
        toast.success('Cập nhật sản phẩm thành công');
      } else {
        await api.post('/products', payload);
        toast.success('Thêm sản phẩm thành công (tồn kho mặc định là 0)');
      }
      setModalOpen(false);
      fetchProducts();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async () => {
    if (!statusTarget) return;
    const nextStatus = statusTarget.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    setStatusLoading(true);
    try {
      await api.patch(`/products/${statusTarget.id}/status`, { status: nextStatus });
      toast.success(
        nextStatus === 'ACTIVE'
          ? `Đã mở lại kinh doanh "${statusTarget.name}"`
          : `Đã ngừng kinh doanh "${statusTarget.name}"`
      );
      setStatusTarget(null);
      fetchProducts();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setStatusLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Quản lý sản phẩm</h1>
        </div>
        {isAdmin && (
          <button type="button" onClick={openCreate} className="btn-primary">
            <Plus className="h-4 w-4" />
            Thêm sản phẩm
          </button>
        )}
      </div>

      <div className="card overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 p-4">
          <div className="relative min-w-[220px] flex-1 max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={filters.search}
              onChange={(e) => {
                setFilters((f) => ({ ...f, search: e.target.value }));
                setPage(1);
              }}
              placeholder="Tìm theo SKU hoặc tên sản phẩm..."
              className="input-base pl-9"
            />
          </div>

          <select
            value={filters.categoryId}
            onChange={(e) => {
              setFilters((f) => ({ ...f, categoryId: e.target.value }));
              setPage(1);
            }}
            className="input-base w-auto min-w-[180px]"
          >
            <option value="">Tất cả danh mục</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={filters.status}
            onChange={(e) => {
              setFilters((f) => ({ ...f, status: e.target.value }));
              setPage(1);
            }}
            className="input-base w-auto min-w-[160px]"
          >
            <option value="">Tất cả trạng thái</option>
            <option value="ACTIVE">Đang bán</option>
            <option value="INACTIVE">Ngừng kinh doanh</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr>
                <th className="th-cell">SKU</th>
                <th className="th-cell">Sản phẩm</th>
                <th className="th-cell">Danh mục</th>
                <th className="th-cell">ĐVT</th>
                <th className="th-cell text-right">Giá nhập</th>
                <th className="th-cell text-right">Giá bán</th>
                <th className="th-cell text-right">Tồn kho</th>
                <th className="th-cell">Trạng thái</th>
                {isAdmin && <th className="th-cell text-right">Thao tác</th>}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={isAdmin ? 9 : 8} className="px-4 py-10 text-center text-sm text-slate-400">
                    Đang tải danh sách sản phẩm...
                  </td>
                </tr>
              ) : products.length === 0 ? (
                <tr>
                  <td colSpan={isAdmin ? 9 : 8}>
                    <EmptyState
                      icon={Package}
                      title="Không tìm thấy sản phẩm"
                      description="Thử thay đổi từ khóa tìm kiếm hoặc bộ lọc danh mục."
                    />
                  </td>
                </tr>
              ) : (
                products.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/70">
                    <td className="td-cell font-mono text-xs font-medium text-slate-600">{p.sku}</td>
                    <td className="td-cell">
                      <div className="flex items-center gap-3">
                        <ShopProductVisual product={p} size="thumb" />
                        <span className="font-medium text-slate-900">{p.name}</span>
                      </div>
                    </td>
                    <td className="td-cell text-slate-600">{p.category?.name}</td>
                    <td className="td-cell text-slate-600">{p.unit}</td>
                    <td className="td-cell text-right tabular-nums text-slate-600">
                      {formatCurrency(p.costPrice)}
                    </td>
                    <td className="td-cell text-right font-semibold tabular-nums text-slate-900">
                      {formatCurrency(p.salePrice)}
                    </td>
                    <td className="td-cell text-right tabular-nums">
                      <span
                        className={`font-semibold ${
                          p.stockQuantity === 0
                            ? 'text-red-600'
                            : p.stockQuantity <= 10
                            ? 'text-amber-600'
                            : 'text-slate-900'
                        }`}
                      >
                        {formatNumber(p.stockQuantity)}
                      </span>
                    </td>
                    <td className="td-cell">
                      <ProductStatusBadge status={p.status} />
                    </td>
                    {isAdmin && (
                      <td className="td-cell text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEdit(p)}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                            title="Sửa thông tin"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setStatusTarget(p)}
                            className={`rounded-lg p-1.5 ${
                              p.status === 'ACTIVE'
                                ? 'text-slate-500 hover:bg-amber-50 hover:text-amber-700'
                                : 'text-emerald-600 hover:bg-emerald-50 hover:text-emerald-800'
                            }`}
                            title={
                              p.status === 'ACTIVE' ? 'Ngừng kinh doanh' : 'Mở lại kinh doanh'
                            }
                          >
                            <Power className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <Pagination pagination={pagination} onPageChange={setPage} />
      </div>

      {/* Add / Edit Product Modal (NO stockQuantity input per business rule) */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Chỉnh sửa sản phẩm' : 'Thêm sản phẩm mới'}
        subtitle={
          editing
            ? `Tồn kho hiện tại: ${editing.stockQuantity} ${editing.unit} (không thể sửa trực tiếp)`
            : 'Sản phẩm mới có tồn kho mặc định bằng 0. Nhập hàng tại mục Nhập kho để tăng tồn.'
        }
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                Mã SKU <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={form.sku}
                onChange={(e) => setForm((f) => ({ ...f, sku: e.target.value }))}
                placeholder="VD: NUOC-004"
                className="input-base font-mono uppercase"
                maxLength={50}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                Đơn vị tính <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={form.unit}
                onChange={(e) => setForm((f) => ({ ...f, unit: e.target.value }))}
                placeholder="VD: Chai, Gói, Hộp, Lốc"
                className="input-base"
                maxLength={30}
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">
              Tên sản phẩm <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="VD: Nước khoáng Aquafina 500ml"
              className="input-base"
              maxLength={150}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">
              Danh mục <span className="text-red-500">*</span>
            </label>
            <select
              value={form.categoryId}
              onChange={(e) => setForm((f) => ({ ...f, categoryId: e.target.value }))}
              className="input-base"
            >
              <option value="">-- Chọn danh mục --</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                Giá nhập tham khảo (VNĐ) <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                min="0"
                step="100"
                value={form.costPrice}
                onChange={(e) => setForm((f) => ({ ...f, costPrice: e.target.value }))}
                className="input-base tabular-nums"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                Giá bán tại quầy (VNĐ) <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                min="0"
                step="100"
                value={form.salePrice}
                onChange={(e) => setForm((f) => ({ ...f, salePrice: e.target.value }))}
                className="input-base tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">
              Ảnh sản phẩm
            </label>
            <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 sm:flex-row sm:items-center">
              <div className="relative h-20 w-24 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-white">
                {form.imageUrl ? (
                  <>
                    <img
                      src={resolveImageUrl(form.imageUrl)}
                      alt="Xem trước ảnh sản phẩm"
                      className="h-full w-full object-contain p-1"
                    />
                    <button
                      type="button"
                      onClick={() => setForm((f) => ({ ...f, imageUrl: '' }))}
                      className="absolute right-1 top-1 rounded-full bg-slate-900/75 p-0.5 text-white hover:bg-red-600"
                      title="Xóa ảnh"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </>
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center text-slate-400">
                    <ImageIcon className="h-5 w-5" />
                    <span className="mt-1 text-[10px]">Chưa có ảnh</span>
                  </div>
                )}
              </div>

              <div className="flex-1 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    onChange={handleImageFileChange}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={uploadingImg}
                    onClick={() => fileInputRef.current?.click()}
                    className="btn-secondary py-1.5 text-xs"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    {uploadingImg ? 'Đang tải ảnh...' : 'Tải ảnh từ máy tính'}
                  </button>
                  <span className="text-[11px] text-slate-500">JPG, PNG, WEBP (tối đa 5MB)</span>
                </div>
                <input
                  type="text"
                  value={form.imageUrl}
                  onChange={(e) => setForm((f) => ({ ...f, imageUrl: e.target.value }))}
                  placeholder="Hoặc dán đường dẫn ảnh (/products/... hoặc https://...)"
                  className="input-base py-1.5 text-xs"
                  maxLength={500}
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-3">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Hủy
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Đang lưu...' : editing ? 'Lưu thay đổi' : 'Thêm sản phẩm'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(statusTarget)}
        onClose={() => setStatusTarget(null)}
        onConfirm={handleToggleStatus}
        title={
          statusTarget?.status === 'ACTIVE'
            ? 'Ngừng kinh doanh sản phẩm'
            : 'Mở lại kinh doanh sản phẩm'
        }
        message={
          statusTarget?.status === 'ACTIVE'
            ? `Bạn muốn chuyển sản phẩm "${statusTarget?.name}" sang trạng thái NGỪNG KINH DOANH?`
            : `Bạn muốn mở lại kinh doanh cho sản phẩm "${statusTarget?.name}"?`
        }
        warningNote={
          statusTarget?.status === 'ACTIVE'
            ? 'Sản phẩm ngừng kinh doanh sẽ không thể tạo đơn hàng mới hoặc nhập kho cho đến khi được mở lại.'
            : 'Sản phẩm sẽ xuất hiện lại trong danh sách bán hàng và nhập kho.'
        }
        confirmLabel={statusTarget?.status === 'ACTIVE' ? 'Ngừng kinh doanh' : 'Mở lại kinh doanh'}
        variant={statusTarget?.status === 'ACTIVE' ? 'danger' : 'primary'}
        loading={statusLoading}
      />
    </div>
  );
}
