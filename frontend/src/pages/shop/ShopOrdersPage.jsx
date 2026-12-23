import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  ShoppingBag,
  User,
  LogOut,
  Search,
  CheckCircle2,
  Clock,
  XCircle,
  PackageCheck,
  QrCode,
} from 'lucide-react';
import api, { getErrorMessage } from '../../services/api';
import { useCart } from '../../context/CartContext';
import { useToast } from '../../context/ToastContext';
import { formatCurrency, formatDateTime } from '../../utils/format';
import ShopProductVisual from '../../components/ShopProductVisual';
import ConfirmDialog from '../../components/ConfirmDialog';
import Modal from '../../components/Modal';
import VietQrCard from '../../components/VietQrCard';

const STATUS_TABS = [
  { id: '', label: 'Tất cả' },
  { id: 'PENDING', label: 'Chờ xác nhận' },
  { id: 'CONFIRMED', label: 'Đã xác nhận' },
  { id: 'CANCELLED', label: 'Đã hủy' },
];

export default function ShopOrdersPage() {
  const { customerProfile, saveCustomerProfile, clearCustomerProfile } = useCart();
  const toast = useToast();

  const [phoneLookup, setPhoneLookup] = useState(customerProfile.phone || '');
  const [activePhone, setActivePhone] = useState(customerProfile.phone || '');
  const [statusFilter, setStatusFilter] = useState('');
  const [sectionTab, setSectionTab] = useState('orders'); // 'orders' | 'profile'

  const [customerData, setCustomerData] = useState(null);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(false);

  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelling, setCancelling] = useState(false);
  const [qrModalOrder, setQrModalOrder] = useState(null);

  const fetchOrders = useCallback(
    async (phoneToQuery, status) => {
      if (!phoneToQuery) return;
      setLoading(true);
      try {
        const res = await api.get('/store/orders', {
          params: {
            phone: phoneToQuery,
            status: status || undefined,
          },
        });
        setCustomerData(res.data.data.customer);
        setOrders(res.data.data.orders || []);
        if (res.data.data.customer) {
          saveCustomerProfile({
            fullName: res.data.data.customer.fullName,
            phone: res.data.data.customer.phone,
            address: res.data.data.customer.address || '',
          });
        }
      } catch (err) {
        toast.error(getErrorMessage(err, 'Không thể tra cứu đơn hàng'));
      } finally {
        setLoading(false);
      }
    },
    [saveCustomerProfile, toast]
  );

  useEffect(() => {
    if (activePhone) {
      fetchOrders(activePhone, statusFilter);
    }
  }, [activePhone, statusFilter, fetchOrders]);

  const handleLookupSubmit = (e) => {
    e.preventDefault();
    const cleaned = phoneLookup.trim();
    if (!cleaned) {
      toast.error('Vui lòng nhập số điện thoại');
      return;
    }
    setActivePhone(cleaned);
    saveCustomerProfile({ phone: cleaned });
  };

  const handleSignOutPhone = () => {
    clearCustomerProfile();
    setActivePhone('');
    setPhoneLookup('');
    setCustomerData(null);
    setOrders([]);
  };

  const handleCancelOrder = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      await api.patch(`/store/orders/${cancelTarget.id}/cancel`, {
        phone: activePhone,
      });
      toast.success(`Đã hủy đơn hàng ${cancelTarget.orderCode}`);
      setCancelTarget(null);
      fetchOrders(activePhone, statusFilter);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setCancelling(false);
    }
  };

  const renderProgressStepper = (order) => {
    if (order.status === 'CANCELLED') {
      return (
        <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50/70 px-4 py-3 text-xs text-red-700">
          <XCircle className="h-4 w-4 shrink-0" />
          <span>
            Đơn hàng đã bị hủy vào lúc{' '}
            <strong className="font-semibold">{formatDateTime(order.cancelledAt)}</strong>
          </span>
        </div>
      );
    }

    const isConfirmed = order.status === 'CONFIRMED';

    return (
      <div className="grid grid-cols-3 gap-2 rounded-xl bg-[#F5F7F4] p-3.5 text-center text-xs">
        <div className="flex flex-col items-center">
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#173B28] text-white">
            <CheckCircle2 className="h-4 w-4" />
          </span>
          <p className="mt-1.5 font-semibold text-[#17231C]">Đã đặt</p>
          <p className="text-[10px] text-[#7A8A80]">{formatDateTime(order.orderDate)}</p>
        </div>

        <div className="flex flex-col items-center">
          <span
            className={`flex h-7 w-7 items-center justify-center rounded-full ${
              isConfirmed ? 'bg-[#173B28] text-white' : 'bg-[#DDE6DF] text-[#5B6B62]'
            }`}
          >
            {isConfirmed ? <CheckCircle2 className="h-4 w-4" /> : <Clock className="h-4 w-4" />}
          </span>
          <p className="mt-1.5 font-semibold text-[#17231C]">Đã xác nhận</p>
          <p className="text-[10px] text-[#7A8A80]">
            {isConfirmed ? formatDateTime(order.confirmedAt) : 'Đang chờ cửa hàng'}
          </p>
        </div>

        <div className="flex flex-col items-center">
          <span
            className={`flex h-7 w-7 items-center justify-center rounded-full ${
              isConfirmed ? 'bg-[#173B28] text-white' : 'bg-[#ECEEE9] text-[#97A69C]'
            }`}
          >
            <PackageCheck className="h-4 w-4" />
          </span>
          <p className="mt-1.5 font-semibold text-[#17231C]">Sẵn sàng / Hoàn tất</p>
          <p className="text-[10px] text-[#7A8A80]">
            {isConfirmed ? 'Đã xuất kho giao hàng' : 'Chưa xuất kho'}
          </p>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <nav className="flex items-center gap-1.5 text-xs text-[#6E7D74]">
          <Link to="/shop" className="hover:text-[#173B28]">
            Cửa hàng
          </Link>
          <span>/</span>
          <span>Tài khoản</span>
          <span>/</span>
          <span className="font-medium text-[#17231C]">Đơn hàng của tôi</span>
        </nav>
        <p className="mt-4 text-[11px] font-semibold uppercase tracking-wider text-[#6E7D74]">
          TÀI KHOẢN
        </p>
        <h1 className="mt-0.5 text-2xl font-bold tracking-tight text-[#17231C]">
          Đơn hàng của tôi
        </h1>
      </div>

      {!activePhone ? (
        <div className="mx-auto max-w-md rounded-2xl border border-[#E9E7DF] bg-white p-7 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#E5EFE6] text-[#173B28]">
            <Search className="h-5 w-5" />
          </div>
          <h2 className="mt-4 text-lg font-bold text-[#17231C]">Tra cứu đơn hàng bằng SĐT</h2>
          <p className="mt-1 text-xs text-[#6B7A71]">
            Nhập số điện thoại bạn đã dùng khi đặt hàng (ví dụ SĐT mẫu: <span className="font-mono font-semibold text-[#173B28]">0901234567</span>).
          </p>
          <form onSubmit={handleLookupSubmit} className="mt-5 space-y-3">
            <input
              type="text"
              value={phoneLookup}
              onChange={(e) => setPhoneLookup(e.target.value)}
              placeholder="Nhập số điện thoại..."
              className="w-full rounded-xl border border-[#E2E0D8] bg-[#FAF9F6] px-4 py-2.5 text-center font-mono text-sm focus:border-[#173B28] focus:bg-white focus:outline-none"
            />
            <button
              type="submit"
              className="w-full rounded-xl bg-[#173B28] py-2.5 text-sm font-semibold text-white hover:bg-[#112D1E]"
            >
              Xem đơn hàng của tôi
            </button>
          </form>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left Account Sidebar (3 cols) */}
          <div className="lg:col-span-3">
            <div className="rounded-2xl border border-[#E9E7DF] bg-white p-4">
              <div className="flex items-center gap-3 border-b border-[#EFECE4] pb-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#E5EFE6] text-xs font-bold text-[#173B28]">
                  {(customerData?.fullName || customerProfile.fullName || 'KH')
                    .slice(0, 2)
                    .toUpperCase()}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-[#17231C]">
                    {customerData?.fullName || customerProfile.fullName || 'Khách hàng'}
                  </p>
                  <p className="font-mono text-xs text-[#6E7D74]">{activePhone}</p>
                </div>
              </div>

              <div className="mt-3 space-y-1 text-sm">
                <button
                  type="button"
                  onClick={() => setSectionTab('orders')}
                  className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left font-medium ${
                    sectionTab === 'orders'
                      ? 'bg-[#DFECDF] text-[#173B28]'
                      : 'text-[#55645B] hover:bg-[#F5F4F0]'
                  }`}
                >
                  <ShoppingBag className="h-4 w-4" />
                  Đơn hàng của tôi
                </button>
                <button
                  type="button"
                  onClick={() => setSectionTab('profile')}
                  className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left font-medium ${
                    sectionTab === 'profile'
                      ? 'bg-[#DFECDF] text-[#173B28]'
                      : 'text-[#55645B] hover:bg-[#F5F4F0]'
                  }`}
                >
                  <User className="h-4 w-4" />
                  Hồ sơ cá nhân
                </button>
                <button
                  type="button"
                  onClick={handleSignOutPhone}
                  className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left font-medium text-[#7A8A80] hover:bg-red-50 hover:text-red-600"
                >
                  <LogOut className="h-4 w-4" />
                  Đổi số điện thoại
                </button>
              </div>
            </div>
          </div>

          {/* Right Orders List / Profile (9 cols) */}
          <div className="space-y-4 lg:col-span-9">
            {sectionTab === 'profile' ? (
              <div className="rounded-2xl border border-[#E9E7DF] bg-white p-6">
                <h2 className="text-base font-bold text-[#17231C]">Thông tin khách hàng</h2>
                <div className="mt-4 divide-y divide-[#EFECE4] text-sm">
                  <div className="flex justify-between py-3">
                    <span className="text-[#6E7D74]">Họ và tên</span>
                    <span className="font-semibold text-[#17231C]">
                      {customerData?.fullName || customerProfile.fullName || '—'}
                    </span>
                  </div>
                  <div className="flex justify-between py-3">
                    <span className="text-[#6E7D74]">Số điện thoại</span>
                    <span className="font-mono font-semibold text-[#17231C]">{activePhone}</span>
                  </div>
                  <div className="flex justify-between py-3">
                    <span className="text-[#6E7D74]">Địa chỉ mặc định</span>
                    <span className="font-medium text-[#17231C]">
                      {customerData?.address || customerProfile.address || 'Chưa cập nhật'}
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <>
                {/* Status Filter Pills */}
                <div className="flex flex-wrap items-center gap-2">
                  {STATUS_TABS.map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setStatusFilter(tab.id)}
                      className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                        statusFilter === tab.id
                          ? 'border-[#173B28] bg-[#173B28] text-white'
                          : 'border-[#E3E1D9] bg-white text-[#526158] hover:border-[#173B28]/50'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {loading ? (
                  <div className="rounded-2xl border border-[#E9E7DF] bg-white py-14 text-center text-sm text-[#7A8A80]">
                    Đang tải đơn hàng của bạn...
                  </div>
                ) : orders.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-[#DCDAD1] bg-white py-14 text-center">
                    <p className="text-sm font-semibold text-[#17231C]">
                      Chưa tìm thấy đơn hàng nào cho SĐT {activePhone}
                    </p>
                    <Link
                      to="/shop"
                      className="mt-4 inline-flex rounded-full bg-[#173B28] px-5 py-2 text-xs font-semibold text-white hover:bg-[#112D1E]"
                    >
                      Mua sắm ngay
                    </Link>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {orders.map((order) => (
                      <div
                        key={order.id}
                        className="rounded-2xl border border-[#E9E7DF] bg-white p-5 space-y-4"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <p className="font-mono text-base font-bold text-[#17231C]">
                              Đơn hàng #{order.orderCode}
                            </p>
                            <p className="text-xs text-[#7A8A80]">
                              Đặt lúc {formatDateTime(order.orderDate)}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-full border border-[#DCE6DE] bg-[#F5F7F4] px-2.5 py-1 text-[11px] font-semibold text-[#44544B]">
                              {order.paymentMethod === 'VIETQR'
                                ? 'VietQR'
                                : order.paymentMethod === 'COD'
                                ? 'COD'
                                : 'Tại quầy'}
                            </span>

                            <span
                              className={`rounded-full px-3 py-1 text-xs font-semibold ${
                                order.status === 'CONFIRMED'
                                  ? 'bg-[#E5EFE6] text-[#173B28]'
                                  : order.status === 'CANCELLED'
                                  ? 'bg-red-50 text-red-700'
                                  : 'bg-amber-50 text-amber-800'
                              }`}
                            >
                              {order.status === 'CONFIRMED'
                                ? 'ĐÃ XÁC NHẬN'
                                : order.status === 'CANCELLED'
                                ? 'ĐÃ HỦY'
                                : 'CHỜ XÁC NHẬN'}
                            </span>

                            {order.status === 'PENDING' && order.paymentMethod === 'VIETQR' && order.vietQr && (
                              <button
                                type="button"
                                onClick={() => setQrModalOrder(order)}
                                className="inline-flex items-center gap-1 rounded-full bg-[#173B28] px-3 py-1 text-xs font-semibold text-white hover:bg-[#112D1E]"
                              >
                                <QrCode className="h-3.5 w-3.5" />
                                Mã VietQR
                              </button>
                            )}

                            {order.status === 'PENDING' && (
                              <button
                                type="button"
                                onClick={() => setCancelTarget(order)}
                                className="rounded-full border border-red-200 px-3 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
                              >
                                Hủy đơn
                              </button>
                            )}
                          </div>
                        </div>

                        {renderProgressStepper(order)}

                        <div className="grid grid-cols-1 gap-4 border-t border-[#EFECE4] pt-4 md:grid-cols-12">
                          <div className="space-y-2.5 md:col-span-7">
                            <p className="text-xs font-semibold text-[#5C6B62]">
                              Sản phẩm trong đơn
                            </p>
                            {order.orderDetails.map((line) => (
                              <div
                                key={line.id}
                                className="flex items-center justify-between gap-3"
                              >
                                <div className="flex min-w-0 items-center gap-2.5">
                                  <ShopProductVisual product={line.product} size="thumb" />
                                  <div className="min-w-0">
                                    <p className="truncate text-sm font-medium text-[#17231C]">
                                      {line.product?.name}
                                    </p>
                                    <p className="text-xs text-[#7A8A80]">
                                      Số lượng: {line.quantity} {line.product?.unit}
                                    </p>
                                  </div>
                                </div>
                                <span className="shrink-0 text-sm font-semibold text-[#17231C] tabular-nums">
                                  {formatCurrency(line.lineTotal)}
                                </span>
                              </div>
                            ))}
                          </div>

                          <div className="space-y-1.5 rounded-xl bg-[#FAF9F6] p-3.5 text-xs text-[#5C6B62] md:col-span-5">
                            <p className="font-semibold text-[#17231C]">Thông tin giao hàng</p>
                            <p className="font-medium text-[#17231C]">
                              {customerData?.fullName} · {activePhone}
                            </p>
                            {customerData?.address && <p>{customerData.address}</p>}
                            {order.note && <p className="text-[#7A8A80]">{order.note}</p>}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EFECE4] pt-3">
                          <div className="text-xs text-[#6E7D74]">
                            {Number(order.discountAmount || 0) > 0 && (
                              <span>
                                Đã giảm{' '}
                                <strong className="text-[#173B28]">
                                  {formatCurrency(order.discountAmount)}
                                </strong>
                                {order.promotionCode ? ` (Mã ${order.promotionCode})` : ''}
                              </span>
                            )}
                          </div>
                          <div className="flex items-baseline gap-2">
                            <span className="text-xs font-medium text-[#5C6B62]">
                              Tổng thanh toán:
                            </span>
                            <span className="text-lg font-bold text-[#173B28] tabular-nums">
                              {formatCurrency(order.totalAmount)}
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        onConfirm={handleCancelOrder}
        title="Hủy đơn hàng"
        message={`Bạn có chắc muốn hủy đơn hàng #${cancelTarget?.orderCode}?`}
        warningNote="Đơn hàng đang chờ xác nhận nên có thể hủy ngay lập tức."
        confirmLabel="Xác nhận hủy"
        variant="danger"
        loading={cancelling}
      />

      <Modal
        open={Boolean(qrModalOrder)}
        onClose={() => setQrModalOrder(null)}
        title={`Thanh toán VietQR — #${qrModalOrder?.orderCode || ''}`}
        maxWidth="max-w-2xl"
      >
        {qrModalOrder && (
          <VietQrCard
            vietQr={qrModalOrder.vietQr}
            orderCode={qrModalOrder.orderCode}
            orderStatus={qrModalOrder.status}
          />
        )}
      </Modal>
    </div>
  );
}
