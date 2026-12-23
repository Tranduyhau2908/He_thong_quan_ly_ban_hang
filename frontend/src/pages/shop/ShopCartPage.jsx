import { useState, useEffect, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  MapPin,
  CreditCard,
  CheckCircle2,
  Minus,
  Plus,
  Trash2,
  ArrowRight,
  ShoppingBag,
  TicketPercent,
  QrCode,
  X,
} from 'lucide-react';
import api, { getErrorMessage } from '../../services/api';
import { useCart } from '../../context/CartContext';
import { useToast } from '../../context/ToastContext';
import { formatCurrency } from '../../utils/format';
import ShopProductVisual from '../../components/ShopProductVisual';
import Modal from '../../components/Modal';
import VietQrCard from '../../components/VietQrCard';

export default function ShopCartPage() {
  const {
    items,
    subtotal,
    customerProfile,
    updateQuantity,
    removeItem,
    clearCart,
    saveCustomerProfile,
  } = useCart();
  const navigate = useNavigate();
  const toast = useToast();

  const [form, setForm] = useState({
    fullName: customerProfile.fullName || '',
    phone: customerProfile.phone || '',
    address: customerProfile.address || '',
    note: '',
  });
  const [paymentMethod, setPaymentMethod] = useState('COD');
  const [vietQrOrder, setVietQrOrder] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [activePromos, setActivePromos] = useState([]);
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState(null);
  const [validatingPromo, setValidatingPromo] = useState(false);

  useEffect(() => {
    api
      .get('/store/promotions')
      .then((res) => setActivePromos(res.data.data || []))
      .catch(() => {});
  }, []);

  const estimatedDiscount = useMemo(() => {
    if (!appliedPromo?.promotion || subtotal <= 0) return 0;
    const p = appliedPromo.promotion;
    if (subtotal < Number(p.minOrderAmount || 0)) return 0;
    let d =
      p.discountType === 'PERCENT'
        ? Math.round((subtotal * Number(p.discountValue)) / 100)
        : Number(p.discountValue);
    if (p.discountType === 'PERCENT' && p.maxDiscountAmount) {
      d = Math.min(d, Number(p.maxDiscountAmount));
    }
    return Math.min(d, subtotal);
  }, [appliedPromo, subtotal]);

  const promoBelowMin =
    appliedPromo?.promotion && subtotal < Number(appliedPromo.promotion.minOrderAmount || 0);

  const finalTotal = Math.max(0, subtotal - estimatedDiscount);

  const handleApplyPromo = async (codeOverride) => {
    const code = (codeOverride ?? promoInput).trim().toUpperCase();
    if (!code) return;
    if (subtotal <= 0) {
      toast.error('Giỏ hàng đang trống');
      return;
    }

    setValidatingPromo(true);
    try {
      const res = await api.post('/store/promotions/validate', {
        code,
        subtotalAmount: subtotal,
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

  const handlePlaceOrder = async (e) => {
    e.preventDefault();
    if (items.length === 0) {
      toast.error('Giỏ hàng đang trống');
      return;
    }
    if (!form.fullName.trim() || !form.phone.trim() || !form.address.trim()) {
      toast.error('Vui lòng điền đầy đủ họ tên, số điện thoại và địa chỉ nhận hàng');
      return;
    }
    if (promoBelowMin) {
      toast.error('Đơn hàng chưa đạt giá trị tối thiểu của mã khuyến mại. Vui lòng gỡ mã hoặc mua thêm');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post('/store/orders', {
        fullName: form.fullName.trim(),
        phone: form.phone.trim(),
        address: form.address.trim(),
        note: form.note.trim() || null,
        promotionCode: appliedPromo?.promotion?.code || null,
        paymentMethod,
        items: items.map((i) => ({
          productId: i.product.id,
          quantity: i.quantity,
        })),
      });

      const created = res.data.data;
      saveCustomerProfile({
        fullName: form.fullName.trim(),
        phone: form.phone.trim(),
        address: form.address.trim(),
      });
      clearCart();
      toast.success(res.data.message || 'Đặt hàng thành công!');

      if (created.paymentMethod === 'VIETQR' && created.vietQr) {
        setVietQrOrder(created);
      } else {
        navigate('/shop/orders');
      }
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <nav className="flex items-center gap-1.5 text-xs text-[#6E7D74]">
          <Link to="/shop" className="hover:text-[#173B28]">
            Cửa hàng
          </Link>
          <span>/</span>
          <span className="font-medium text-[#17231C]">Giỏ hàng & thanh toán</span>
        </nav>
        <p className="mt-4 text-[11px] font-semibold uppercase tracking-wider text-[#6E7D74]">
          THANH TOÁN
        </p>
        <h1 className="mt-0.5 text-2xl font-bold tracking-tight text-[#17231C]">
          Giỏ hàng & thanh toán
        </h1>
      </div>

      {items.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#DCDAD1] bg-white px-6 py-16 text-center">
          <ShoppingBag className="h-11 w-11 text-[#97A69C]" />
          <p className="mt-3 text-base font-semibold text-[#17231C]">Giỏ hàng của bạn đang trống</p>
          <p className="mt-1 text-sm text-[#6B7A71]">
            Hãy quay lại cửa hàng để chọn những món đồ thiết yếu nhé.
          </p>
          <Link
            to="/shop"
            className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#173B28] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#112D1E]"
          >
            Tiếp tục mua sắm
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      ) : (
        <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left: Delivery Address & Payment Method (7 cols) */}
          <div className="space-y-5 lg:col-span-7">
            <div className="rounded-2xl border border-[#E9E7DF] bg-white p-6">
              <div className="mb-4 flex items-center gap-2 text-base font-semibold text-[#17231C]">
                <MapPin className="h-4 w-4 text-[#173B28]" />
                Địa chỉ giao hàng
              </div>

              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-[#4F5E55]">
                      Họ và tên <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={form.fullName}
                      onChange={(e) => setForm((f) => ({ ...f, fullName: e.target.value }))}
                      placeholder="VD: Nguyễn Minh Anh"
                      className="w-full rounded-xl border border-[#E2E0D8] bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#17231C] focus:border-[#173B28] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-[#4F5E55]">
                      Số điện thoại <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={form.phone}
                      onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                      placeholder="VD: 0901234567"
                      className="w-full rounded-xl border border-[#E2E0D8] bg-[#FAF9F6] px-3.5 py-2.5 font-mono text-sm text-[#17231C] focus:border-[#173B28] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#4F5E55]">
                    Địa chỉ nhận hàng <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={form.address}
                    onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
                    placeholder="Số nhà, đường, phường/xã, quận/huyện"
                    className="w-full rounded-xl border border-[#E2E0D8] bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#17231C] focus:border-[#173B28] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#4F5E55]">
                    Ghi chú đơn hàng (không bắt buộc)
                  </label>
                  <input
                    type="text"
                    value={form.note}
                    onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))}
                    placeholder="Ví dụ: Gọi điện trước khi giao"
                    className="w-full rounded-xl border border-[#E2E0D8] bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#17231C] focus:border-[#173B28] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-[#E9E7DF] bg-white p-6">
              <div className="mb-4 flex items-center gap-2 text-base font-semibold text-[#17231C]">
                <CreditCard className="h-4 w-4 text-[#173B28]" />
                Phương thức thanh toán
              </div>

              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() => setPaymentMethod('COD')}
                  className={`flex w-full items-start gap-3 rounded-xl border p-4 text-left transition-colors ${
                    paymentMethod === 'COD'
                      ? 'border-[#173B28] bg-[#F2F7F3]'
                      : 'border-[#E6E4DC] bg-white hover:border-[#C5D5C8]'
                  }`}
                >
                  <CheckCircle2
                    className={`mt-0.5 h-5 w-5 shrink-0 ${
                      paymentMethod === 'COD' ? 'text-[#173B28]' : 'text-[#C2CCC5]'
                    }`}
                  />
                  <div>
                    <p className="text-sm font-semibold text-[#17231C]">
                      Thanh toán khi nhận hàng (COD)
                    </p>
                    <p className="mt-0.5 text-xs text-[#5A6A61]">
                      Thanh toán tiền mặt trực tiếp khi nhận đơn hoặc khi ghé quầy lấy hàng.
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentMethod('VIETQR')}
                  className={`flex w-full items-center gap-3 rounded-xl border p-4 text-left transition-colors ${
                    paymentMethod === 'VIETQR'
                      ? 'border-[#173B28] bg-[#F2F7F3]'
                      : 'border-[#E6E4DC] bg-white hover:border-[#C5D5C8]'
                  }`}
                >
                  <QrCode
                    className={`h-5 w-5 shrink-0 ${
                      paymentMethod === 'VIETQR' ? 'text-[#173B28]' : 'text-[#97A69C]'
                    }`}
                  />
                  <div className="flex flex-1 flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-[#17231C]">
                      Chuyển khoản ngân hàng qua VietQR
                    </p>
                    <span className="rounded-full bg-[#DFECDF] px-2 py-0.5 text-[10px] font-bold text-[#173B28]">
                      Napas 247
                    </span>
                  </div>
                </button>
              </div>
            </div>
          </div>

          {/* Right: Order Summary Card (5 cols) */}
          <div className="lg:col-span-5">
            <div className="sticky top-24 rounded-2xl border border-[#E9E7DF] bg-white p-6">
              <div className="mb-4 flex items-center gap-2 text-base font-semibold text-[#17231C]">
                <ShoppingBag className="h-4 w-4 text-[#173B28]" />
                Đơn hàng của bạn
              </div>

              <div className="max-h-72 space-y-3.5 overflow-y-auto pr-1">
                {items.map(({ product, quantity }) => (
                  <div
                    key={product.id}
                    className="flex items-start justify-between gap-3 border-b border-[#F2F0E9] pb-3.5 last:border-b-0"
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      <ShopProductVisual product={product} size="thumb" />
                      <div className="min-w-0">
                        <Link
                          to={`/shop/products/${product.id}`}
                          className="line-clamp-1 text-sm font-semibold text-[#17231C] hover:text-[#173B28]"
                        >
                          {product.name}
                        </Link>
                        <p className="text-xs text-[#7A8A80]">
                          {formatCurrency(product.salePrice)} / {product.unit}
                        </p>
                        <div className="mt-2 flex items-center gap-2">
                          <div className="inline-flex items-center rounded-lg border border-[#E3E1D9]">
                            <button
                              type="button"
                              onClick={() =>
                                quantity > 1
                                  ? updateQuantity(product.id, quantity - 1)
                                  : removeItem(product.id)
                              }
                              className="px-2 py-0.5 text-[#44544B] hover:bg-[#F5F4F0]"
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <span className="px-2.5 text-xs font-semibold tabular-nums">
                              {quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateQuantity(product.id, quantity + 1)}
                              className="px-2 py-0.5 text-[#44544B] hover:bg-[#F5F4F0]"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeItem(product.id)}
                            className="inline-flex items-center gap-1 text-xs text-[#8A968F] hover:text-red-600"
                          >
                            <Trash2 className="h-3 w-3" /> Xóa
                          </button>
                        </div>
                      </div>
                    </div>

                    <p className="shrink-0 text-sm font-bold text-[#17231C] tabular-nums">
                      {formatCurrency(Number(product.salePrice) * quantity)}
                    </p>
                  </div>
                ))}
              </div>

              {/* Promo Code Input */}
              <div className="mt-4 rounded-xl border border-[#ECEAE2] bg-[#FAF9F6] p-3">
                <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-[#44544B]">
                  <TicketPercent className="h-3.5 w-3.5 text-[#173B28]" />
                  Mã khuyến mại
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={promoInput}
                    onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                    placeholder="Nhập mã (VD: GIAM10)"
                    className="flex-1 rounded-lg border border-[#E2E0D8] bg-white px-3 py-1.5 font-mono text-xs uppercase focus:border-[#173B28] focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={validatingPromo || !promoInput.trim()}
                    onClick={() => handleApplyPromo()}
                    className="rounded-lg bg-[#DFECDF] px-3 py-1.5 text-xs font-semibold text-[#173B28] hover:bg-[#CFE3CF] disabled:opacity-50"
                  >
                    {validatingPromo ? '...' : 'Áp dụng'}
                  </button>
                </div>

                {activePromos.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {activePromos.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => handleApplyPromo(p.code)}
                        className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                          appliedPromo?.promotion?.code === p.code
                            ? 'border-[#173B28] bg-[#173B28] text-white'
                            : 'border-[#DCDAD1] bg-white text-[#44544B] hover:border-[#173B28]'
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
                    className={`mt-2 flex items-center justify-between rounded-lg px-2.5 py-1.5 text-xs ${
                      promoBelowMin
                        ? 'bg-amber-50 text-amber-800'
                        : 'bg-[#E5EFE6] text-[#173B28]'
                    }`}
                  >
                    <span>
                      {promoBelowMin
                        ? `Cần tối thiểu ${formatCurrency(appliedPromo.promotion.minOrderAmount)}`
                        : `Mã ${appliedPromo.promotion.code}: -${formatCurrency(estimatedDiscount)}`}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setAppliedPromo(null);
                        setPromoInput('');
                      }}
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>

              {/* Totals */}
              <div className="mt-4 space-y-2 border-t border-[#EFECE4] pt-4 text-sm">
                <div className="flex justify-between text-[#5C6B62]">
                  <span>Tạm tính</span>
                  <span className="font-medium tabular-nums">{formatCurrency(subtotal)}</span>
                </div>
                {estimatedDiscount > 0 && (
                  <div className="flex justify-between text-[#173B28]">
                    <span>Giảm giá khuyến mại</span>
                    <span className="font-semibold tabular-nums">
                      -{formatCurrency(estimatedDiscount)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between text-[#5C6B62]">
                  <span>Phí giao hàng</span>
                  <span className="font-medium text-[#173B28]">Miễn phí</span>
                </div>
                <div className="flex items-baseline justify-between border-t border-[#EFECE4] pt-3">
                  <span className="font-bold text-[#17231C]">Tổng thanh toán</span>
                  <span className="text-xl font-bold text-[#173B28] tabular-nums">
                    {formatCurrency(finalTotal)}
                  </span>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#173B28] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#112D1E] disabled:opacity-50"
              >
                {submitting
                  ? 'Đang gửi đơn hàng...'
                  : paymentMethod === 'VIETQR'
                  ? 'Đặt hàng & Hiện mã VietQR'
                  : 'Đặt hàng'}
                <ArrowRight className="h-4 w-4" />
              </button>
              <p className="mt-2 text-center text-[11px] text-[#7A8A80]">
                {paymentMethod === 'VIETQR'
                  ? 'Mã QR chuyển khoản sẽ hiển thị ngay sau khi tạo đơn.'
                  : 'Bạn chưa cần thanh toán ở bước này. Cửa hàng sẽ xác nhận đơn ngay.'}
              </p>
            </div>
          </div>
        </form>
      )}

      {/* VietQR Modal shown immediately after placing a VIETQR online order */}
      <Modal
        open={Boolean(vietQrOrder)}
        onClose={() => {
          setVietQrOrder(null);
          navigate('/shop/orders');
        }}
        title={`Đặt hàng thành công — #${vietQrOrder?.orderCode || ''}`}
        subtitle="Quét mã VietQR bên dưới để hoàn tất chuyển khoản cho cửa hàng"
        maxWidth="max-w-2xl"
      >
        {vietQrOrder && (
          <div className="space-y-4">
            <VietQrCard
              vietQr={vietQrOrder.vietQr}
              orderCode={vietQrOrder.orderCode}
              orderStatus={vietQrOrder.status}
            />
            <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => {
                  setVietQrOrder(null);
                  navigate('/shop/orders');
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-[#173B28] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#112D1E]"
              >
                Tôi đã chuyển khoản — Xem đơn hàng
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
