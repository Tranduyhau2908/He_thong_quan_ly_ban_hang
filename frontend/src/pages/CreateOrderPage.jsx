import { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  Search,
  Plus,
  Minus,
  Trash2,
  ArrowLeft,
  ShoppingBag,
  UserCheck,
  TicketPercent,
  Percent,
  Banknote,
  QrCode,
  X,
} from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatCurrency, formatNumber } from '../utils/format';
import ShopProductVisual from '../components/ShopProductVisual';

export default function CreateOrderPage() {
  const { isAdmin } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();

  const [products, setProducts] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [activePromos, setActivePromos] = useState([]);
  const [search, setSearch] = useState('');
  const [loadingProducts, setLoadingProducts] = useState(true);

  const [customerId, setCustomerId] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [note, setNote] = useState('');
  const [cart, setCart] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  // Discount state: 'none' | 'promo' | 'manual'
  const [discountMode, setDiscountMode] = useState('promo');
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState(null); // { promotion, discountAmount }
  const [validatingPromo, setValidatingPromo] = useState(false);
  const [manualPercent, setManualPercent] = useState('');

  useEffect(() => {
    api
      .get('/customers', { params: { all: 'true' } })
      .then((res) => setCustomers(res.data.data || []))
      .catch(() => {});

    api
      .get('/promotions', { params: { activeOnly: 'true' } })
      .then((res) => setActivePromos(res.data.data || []))
      .catch(() => {});
  }, []);

  const fetchAvailableProducts = useCallback(async () => {
    setLoadingProducts(true);
    try {
      const res = await api.get('/products', {
        params: {
          status: 'ACTIVE',
          inStockOnly: 'true',
          search: search.trim() || undefined,
          limit: 50,
          sortBy: 'nameAsc',
        },
      });
      setProducts(res.data.data || []);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Không thể tải danh sách sản phẩm bán'));
    } finally {
      setLoadingProducts(false);
    }
  }, [search, toast]);

  useEffect(() => {
    const timer = setTimeout(fetchAvailableProducts, 180);
    return () => clearTimeout(timer);
  }, [fetchAvailableProducts]);

  const addToCart = (product) => {
    setCart((prev) => {
      const existing = prev.find((item) => item.product.id === product.id);
      if (existing) {
        if (existing.quantity >= product.stockQuantity) {
          toast.error(
            `Sản phẩm "${product.name}" chỉ còn ${product.stockQuantity} ${product.unit} trong kho`
          );
          return prev;
        }
        return prev.map((item) =>
          item.product.id === product.id ? { ...item, quantity: item.quantity + 1 } : item
        );
      }
      return [...prev, { product, quantity: 1 }];
    });
  };

  const updateQuantity = (productId, nextQty) => {
    setCart((prev) =>
      prev.map((item) => {
        if (item.product.id !== productId) return item;
        const parsed = parseInt(nextQty, 10);
        if (Number.isNaN(parsed) || parsed < 1) return { ...item, quantity: 1 };
        if (parsed > item.product.stockQuantity) {
          toast.error(
            `Vượt tồn kho! "${item.product.name}" hiện còn ${item.product.stockQuantity} ${item.product.unit}`
          );
          return { ...item, quantity: item.product.stockQuantity };
        }
        return { ...item, quantity: parsed };
      })
    );
  };

  const removeFromCart = (productId) => {
    setCart((prev) => prev.filter((item) => item.product.id !== productId));
  };

  const subtotalAmount = useMemo(
    () => cart.reduce((sum, item) => sum + Number(item.product.salePrice) * item.quantity, 0),
    [cart]
  );

  const totalItems = useMemo(() => cart.reduce((sum, item) => sum + item.quantity, 0), [cart]);

  // Recalculate promo preview live when cart subtotal changes
  const estimatedDiscount = useMemo(() => {
    if (subtotalAmount <= 0) return 0;
    if (discountMode === 'promo' && appliedPromo?.promotion) {
      const p = appliedPromo.promotion;
      if (subtotalAmount < Number(p.minOrderAmount || 0)) return 0;
      let d =
        p.discountType === 'PERCENT'
          ? Math.round((subtotalAmount * Number(p.discountValue)) / 100)
          : Number(p.discountValue);
      if (p.discountType === 'PERCENT' && p.maxDiscountAmount) {
        d = Math.min(d, Number(p.maxDiscountAmount));
      }
      return Math.min(d, subtotalAmount);
    }
    if (discountMode === 'manual') {
      const pct = Number(manualPercent || 0);
      if (!Number.isFinite(pct) || pct <= 0) return 0;
      return Math.min(Math.round((subtotalAmount * Math.min(pct, 100)) / 100), subtotalAmount);
    }
    return 0;
  }, [subtotalAmount, discountMode, appliedPromo, manualPercent]);

  const promoBelowMin =
    discountMode === 'promo' &&
    appliedPromo?.promotion &&
    subtotalAmount < Number(appliedPromo.promotion.minOrderAmount || 0);

  const finalTotal = Math.max(0, subtotalAmount - estimatedDiscount);

  const handleApplyPromo = async (codeOverride) => {
    const code = (codeOverride ?? promoInput).trim().toUpperCase();
    if (!code) {
      toast.error('Vui lòng nhập hoặc chọn mã khuyến mại');
      return;
    }
    if (subtotalAmount <= 0) {
      toast.error('Vui lòng chọn ít nhất 1 sản phẩm trước khi áp dụng mã khuyến mại');
      return;
    }

    setValidatingPromo(true);
    try {
      const res = await api.post('/promotions/validate', {
        code,
        subtotalAmount,
      });
      setAppliedPromo(res.data.data);
      setPromoInput(code);
      toast.success(`Đã áp dụng mã "${code}" (-${formatCurrency(res.data.data.discountAmount)})`);
    } catch (err) {
      setAppliedPromo(null);
      toast.error(getErrorMessage(err));
    } finally {
      setValidatingPromo(false);
    }
  };

  const clearPromo = () => {
    setAppliedPromo(null);
    setPromoInput('');
  };

  const handleSubmitOrder = async (e) => {
    e.preventDefault();
    if (cart.length === 0) {
      toast.error('Vui lòng chọn ít nhất 1 sản phẩm vào đơn hàng');
      return;
    }

    if (promoBelowMin) {
      toast.error(
        `Đơn chưa đạt giá trị tối thiểu cho mã "${appliedPromo.promotion.code}". Vui lòng thêm hàng hoặc gỡ mã`
      );
      return;
    }

    const payload = {
      customerId: customerId ? Number(customerId) : null,
      paymentMethod,
      note: note.trim() || null,
      items: cart.map((item) => ({
        productId: item.product.id,
        quantity: item.quantity,
      })),
    };

    if (discountMode === 'promo' && appliedPromo?.promotion?.code) {
      payload.promotionCode = appliedPromo.promotion.code;
    } else if (discountMode === 'manual' && Number(manualPercent) > 0) {
      payload.manualDiscountPercent = Number(manualPercent);
    }

    setSubmitting(true);
    try {
      const res = await api.post('/orders', payload);
      const created = res.data.data;
      toast.success(`Đã tạo đơn ${created.orderCode} (Chờ xác nhận)`);
      navigate(`/orders/${created.id}`);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <Link
            to="/orders"
            className="mb-1 inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Quay lại danh sách đơn hàng
          </Link>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Tạo đơn hàng tại quầy
          </h1>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Product Quick Picker (7 cols) */}
        <div className="card flex flex-col overflow-hidden lg:col-span-7">
          <div className="border-b border-slate-200 p-4">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm nhanh sản phẩm đang bán còn tồn theo tên hoặc mã SKU..."
                className="input-base pl-9"
              />
            </div>
            <p className="mt-2 text-xs text-slate-500">
              Chỉ hiển thị sản phẩm đang kinh doanh và có tồn kho &gt; 0. Nhấn vào sản phẩm để thêm nhanh.
            </p>
          </div>

          <div className="grid max-h-[650px] grid-cols-1 gap-2.5 overflow-y-auto p-4 sm:grid-cols-2">
            {loadingProducts ? (
              <div className="col-span-full py-12 text-center text-sm text-slate-400">
                Đang tải danh sách sản phẩm...
              </div>
            ) : products.length === 0 ? (
              <div className="col-span-full py-12 text-center text-sm text-slate-400">
                Không có sản phẩm nào phù hợp hoặc tất cả đã hết hàng.
              </div>
            ) : (
              products.map((p) => {
                const inCart = cart.find((c) => c.product.id === p.id);
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => addToCart(p)}
                    className={`flex flex-col justify-between rounded-xl border p-3 text-left transition-colors ${
                      inCart
                        ? 'border-brand-600 bg-brand-50/50'
                        : 'border-slate-200 bg-white hover:border-brand-500/60 hover:bg-slate-50/70'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <ShopProductVisual product={p} size="pos" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-1.5">
                          <span className="font-mono text-[11px] font-medium text-slate-500">
                            {p.sku}
                          </span>
                          <span
                            className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium tabular-nums ${
                              p.stockQuantity <= 10
                                ? 'bg-amber-50 text-amber-800'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            Tồn: {formatNumber(p.stockQuantity)}
                          </span>
                        </div>
                        <p className="mt-1 line-clamp-2 text-sm font-semibold text-slate-900">
                          {p.name}
                        </p>
                      </div>
                    </div>
                    <div className="mt-2.5 flex items-center justify-between border-t border-slate-100 pt-2">
                      <span className="text-sm font-bold text-brand-700 tabular-nums">
                        {formatCurrency(p.salePrice)}
                        <span className="text-xs font-normal text-slate-400">/{p.unit}</span>
                      </span>
                      {inCart ? (
                        <span className="rounded-md bg-brand-600 px-2 py-0.5 text-xs font-semibold text-white tabular-nums">
                          Đã chọn: {inCart.quantity}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-brand-700">
                          <Plus className="h-3.5 w-3.5" /> Thêm
                        </span>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right: Order Cart / Receipt Panel (5 cols) */}
        <form onSubmit={handleSubmitOrder} className="card flex flex-col overflow-hidden lg:col-span-5">
          <div className="border-b border-slate-200 bg-slate-50/80 px-5 py-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShoppingBag className="h-4 w-4 text-brand-600" />
                <h2 className="text-base font-semibold text-slate-900">Phiếu đơn hàng</h2>
              </div>
              <span className="text-xs font-medium text-slate-500">
                {cart.length} mặt hàng ({totalItems} SP)
              </span>
            </div>
          </div>

          <div className="space-y-4 p-5">
            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-700">
                <UserCheck className="h-3.5 w-3.5 text-slate-400" />
                Khách hàng
              </label>
              <select
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
                className="input-base"
              >
                <option value="">Khách lẻ (không lưu thông tin khách)</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.fullName} {c.phone ? `— ${c.phone}` : ''}
                  </option>
                ))}
              </select>
            </div>

            <div className="max-h-60 space-y-2.5 overflow-y-auto pr-1">
              {cart.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 py-8 text-center text-xs text-slate-400">
                  Chưa có sản phẩm nào trong đơn. Nhấn chọn sản phẩm ở danh sách bên trái.
                </div>
              ) : (
                cart.map(({ product, quantity }) => (
                  <div
                    key={product.id}
                    className="rounded-lg border border-slate-200 bg-white p-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <ShopProductVisual product={product} size="thumb" />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-slate-900">
                            {product.name}
                          </p>
                          <p className="text-xs text-slate-500 tabular-nums">
                            {formatCurrency(product.salePrice)} / {product.unit} (Tồn:{' '}
                            {product.stockQuantity})
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeFromCart(product.id)}
                        className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                        title="Xóa khỏi đơn"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="mt-2.5 flex items-center justify-between">
                      <div className="inline-flex items-center rounded-lg border border-slate-200">
                        <button
                          type="button"
                          onClick={() =>
                            quantity > 1
                              ? updateQuantity(product.id, quantity - 1)
                              : removeFromCart(product.id)
                          }
                          className="px-2 py-1 text-slate-600 hover:bg-slate-100"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <input
                          type="number"
                          min="1"
                          max={product.stockQuantity}
                          value={quantity}
                          onChange={(e) => updateQuantity(product.id, e.target.value)}
                          className="w-12 border-x border-slate-200 py-1 text-center text-xs font-semibold tabular-nums focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => updateQuantity(product.id, quantity + 1)}
                          className="px-2 py-1 text-slate-600 hover:bg-slate-100"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <span className="text-sm font-semibold text-slate-900 tabular-nums">
                        {formatCurrency(Number(product.salePrice) * quantity)}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Promotion / Discount Section */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700">Khuyến mại / Chiết khấu</span>
                <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => {
                      setDiscountMode('promo');
                      setManualPercent('');
                    }}
                    className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-medium ${
                      discountMode === 'promo'
                        ? 'bg-brand-600 text-white'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <TicketPercent className="h-3 w-3" />
                    Mã KM
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDiscountMode('manual');
                      clearPromo();
                    }}
                    className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-medium ${
                      discountMode === 'manual'
                        ? 'bg-brand-600 text-white'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <Percent className="h-3 w-3" />
                    Chiết khấu %
                  </button>
                </div>
              </div>

              {discountMode === 'promo' ? (
                <div className="space-y-2">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={promoInput}
                      onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                      placeholder="Nhập mã (VD: GIAM10)"
                      className="input-base font-mono text-xs uppercase"
                    />
                    <button
                      type="button"
                      disabled={validatingPromo || !promoInput.trim()}
                      onClick={() => handleApplyPromo()}
                      className="btn-secondary shrink-0 px-3 py-1.5 text-xs"
                    >
                      {validatingPromo ? '...' : 'Áp dụng'}
                    </button>
                  </div>

                  {activePromos.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {activePromos.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => handleApplyPromo(p.code)}
                          className={`rounded-full border px-2 py-0.5 font-mono text-[11px] font-medium transition-colors ${
                            appliedPromo?.promotion?.code === p.code
                              ? 'border-brand-600 bg-brand-600 text-white'
                              : 'border-slate-200 bg-white text-slate-700 hover:border-brand-500'
                          }`}
                          title={p.name}
                        >
                          {p.code}
                        </button>
                      ))}
                    </div>
                  )}

                  {appliedPromo?.promotion && (
                    <div
                      className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-xs ${
                        promoBelowMin
                          ? 'border-amber-200 bg-amber-50 text-amber-800'
                          : 'border-emerald-200 bg-emerald-50 text-emerald-900'
                      }`}
                    >
                      <span className="truncate">
                        {promoBelowMin
                          ? `Chưa đạt đơn tối thiểu ${formatCurrency(appliedPromo.promotion.minOrderAmount)}`
                          : `Đang áp dụng ${appliedPromo.promotion.code} (-${formatCurrency(estimatedDiscount)})`}
                      </span>
                      <button
                        type="button"
                        onClick={clearPromo}
                        className="ml-2 shrink-0 rounded p-0.5 hover:bg-black/5"
                        title="Gỡ mã"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min="0"
                      max={isAdmin ? '100' : '10'}
                      step="0.5"
                      value={manualPercent}
                      onChange={(e) => setManualPercent(e.target.value)}
                      placeholder={isAdmin ? 'Nhập % giảm (0 - 100)' : 'Tối đa 10% đối với Staff'}
                      className="input-base text-xs tabular-nums"
                    />
                    <span className="text-xs font-semibold text-slate-500">%</span>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    {isAdmin
                      ? 'Quản trị viên được phép chiết khấu trực tiếp tối đa 100%.'
                      : 'Nhân viên được chiết khấu trực tiếp tối đa 10% (vượt 10% sẽ bị chặn 403).'}
                  </p>
                </div>
              )}
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                Phương thức thanh toán
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPaymentMethod('CASH')}
                  className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                    paymentMethod === 'CASH'
                      ? 'border-brand-600 bg-brand-50 text-brand-700'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Banknote className="h-4 w-4" />
                  Tiền mặt
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod('VIETQR')}
                  className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                    paymentMethod === 'VIETQR'
                      ? 'border-brand-600 bg-brand-50 text-brand-700'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <QrCode className="h-4 w-4" />
                  Chuyển khoản VietQR
                </button>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                Ghi chú đơn hàng
              </label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="VD: Khách trả tiền mặt tại quầy"
                className="input-base"
                maxLength={255}
              />
            </div>
          </div>

          <div className="mt-auto border-t border-slate-200 bg-slate-50/70 p-5">
            <div className="mb-3 space-y-1.5 text-sm">
              <div className="flex items-center justify-between text-slate-600">
                <span>Tạm tính</span>
                <span className="font-medium tabular-nums">{formatCurrency(subtotalAmount)}</span>
              </div>
              {estimatedDiscount > 0 && (
                <div className="flex items-center justify-between text-emerald-700">
                  <span>
                    Giảm giá{' '}
                    {appliedPromo?.promotion?.code
                      ? `(${appliedPromo.promotion.code})`
                      : manualPercent
                      ? `(${manualPercent}%)`
                      : ''}
                  </span>
                  <span className="font-semibold tabular-nums">
                    -{formatCurrency(estimatedDiscount)}
                  </span>
                </div>
              )}
              <div className="flex items-baseline justify-between border-t border-slate-200 pt-2">
                <span className="font-semibold text-slate-900">Khách cần trả</span>
                <span className="text-2xl font-bold text-brand-700 tabular-nums">
                  {formatCurrency(finalTotal)}
                </span>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting || cart.length === 0}
              className="btn-primary w-full py-2.5"
            >
              {submitting ? 'Đang tạo đơn...' : 'Tạo đơn hàng (Chờ xác nhận)'}
            </button>
            <p className="mt-2 text-center text-[11px] text-slate-500">
              Đơn tạo xong ở trạng thái Chờ xác nhận. Tồn kho sẽ trừ khi bấm Xác nhận đơn.
            </p>
          </div>
        </form>
      </div>
    </div>
  );
}
