import { useState, useEffect, useCallback } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  XCircle,
  User,
  Calendar,
  FileText,
  UserCheck,
} from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import { formatCurrency, formatDateTime, formatNumber } from '../utils/format';
import { OrderStatusBadge } from '../components/StatusBadge';
import ConfirmDialog from '../components/ConfirmDialog';
import VietQrCard from '../components/VietQrCard';
import ShopProductVisual from '../components/ShopProductVisual';

export default function OrderDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  const fetchOrder = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(`/orders/${id}`);
      setOrder(res.data.data);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Không thể tải thông tin đơn hàng'));
      if (err.response?.status === 403 || err.response?.status === 404) {
        navigate('/orders', { replace: true });
      }
    } finally {
      setLoading(false);
    }
  }, [id, navigate, toast]);

  useEffect(() => {
    fetchOrder();
  }, [fetchOrder]);

  const handleConfirmOrder = async () => {
    setActionLoading(true);
    try {
      const res = await api.patch(`/orders/${id}/confirm`);
      setOrder(res.data.data);
      setConfirmOpen(false);
      toast.success(res.data.message || 'Xác nhận đơn hàng thành công');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setActionLoading(false);
    }
  };

  const handleCancelOrder = async () => {
    setActionLoading(true);
    try {
      const res = await api.patch(`/orders/${id}/cancel`);
      setOrder(res.data.data);
      setCancelOpen(false);
      toast.success(res.data.message || 'Đã hủy đơn hàng');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="card py-16 text-center text-sm text-slate-400">
        Đang tải chi tiết đơn hàng...
      </div>
    );
  }

  if (!order) return null;

  const canConfirm = order.status === 'PENDING';
  const canCancel = order.status === 'PENDING' || order.status === 'CONFIRMED';

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <Link
            to="/orders"
            className="mb-1 inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Danh sách đơn hàng
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-mono text-2xl font-bold tracking-tight text-slate-900">
              {order.orderCode}
            </h1>
            <OrderStatusBadge status={order.status} />
            <span className="inline-flex items-center rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-xs font-medium text-slate-700">
              {order.paymentMethod === 'VIETQR'
                ? 'Thanh toán: VietQR'
                : order.paymentMethod === 'COD'
                ? 'Thanh toán: COD'
                : 'Thanh toán: Tiền mặt'}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {canConfirm && (
            <button
              type="button"
              onClick={() => setConfirmOpen(true)}
              className="btn-primary"
            >
              <CheckCircle2 className="h-4 w-4" />
              Xác nhận đơn
            </button>
          )}
          {canCancel && (
            <button
              type="button"
              onClick={() => setCancelOpen(true)}
              className="btn-danger"
            >
              <XCircle className="h-4 w-4" />
              Hủy đơn hàng
            </button>
          )}
        </div>
      </div>

      {/* Metadata Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="card p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <UserCheck className="h-4 w-4 text-slate-400" />
            Khách hàng
          </div>
          <p className="mt-2 text-sm font-semibold text-slate-900">
            {order.customer ? order.customer.fullName : 'Khách lẻ'}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            {order.customer?.phone || 'Không có số điện thoại'}
          </p>
          {order.customer?.address && (
            <p className="mt-0.5 text-xs text-slate-500">{order.customer.address}</p>
          )}
        </div>

        <div className="card p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <User className="h-4 w-4 text-slate-400" />
            Nhân viên lập đơn
          </div>
          <p className="mt-2 text-sm font-semibold text-slate-900">{order.user?.fullName}</p>
          <p className="mt-0.5 font-mono text-xs text-slate-500">@{order.user?.username}</p>
        </div>

        <div className="card p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <Calendar className="h-4 w-4 text-slate-400" />
            Mốc thời gian
          </div>
          <div className="mt-2 space-y-1 text-xs text-slate-600">
            <p>
              Ngày lập: <span className="font-medium text-slate-900">{formatDateTime(order.orderDate)}</span>
            </p>
            {order.confirmedAt && (
              <p>
                Xác nhận:{' '}
                <span className="font-medium text-emerald-700">
                  {formatDateTime(order.confirmedAt)}
                </span>
              </p>
            )}
            {order.cancelledAt && (
              <p>
                Hủy đơn:{' '}
                <span className="font-medium text-red-700">{formatDateTime(order.cancelledAt)}</span>
              </p>
            )}
          </div>
        </div>
      </div>

      {order.note && (
        <div className="card flex items-start gap-2.5 p-4 text-sm text-slate-700">
          <FileText className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
          <div>
            <span className="font-medium text-slate-900">Ghi chú: </span>
            {order.note}
          </div>
        </div>
      )}

      {order.paymentMethod === 'VIETQR' && order.vietQr && order.status !== 'CANCELLED' && (
        <VietQrCard
          vietQr={order.vietQr}
          orderCode={order.orderCode}
          orderStatus={order.status}
        />
      )}

      {/* Order Items Table */}
      <div className="card overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="text-base font-semibold text-slate-900">Chi tiết hàng hóa</h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr>
                <th className="th-cell">SKU</th>
                <th className="th-cell">Tên sản phẩm</th>
                <th className="th-cell">ĐVT</th>
                <th className="th-cell text-right">Đơn giá tại lúc bán</th>
                <th className="th-cell text-right">Số lượng</th>
                <th className="th-cell text-right">Thành tiền</th>
              </tr>
            </thead>
            <tbody>
              {order.orderDetails.map((line) => (
                <tr key={line.id}>
                  <td className="td-cell font-mono text-xs text-slate-600">
                    {line.product?.sku}
                  </td>
                  <td className="td-cell">
                    <div className="flex items-center gap-2.5">
                      <ShopProductVisual product={line.product} size="thumb" />
                      <span className="font-medium text-slate-900">{line.product?.name}</span>
                    </div>
                  </td>
                  <td className="td-cell text-slate-600">{line.product?.unit}</td>
                  <td className="td-cell text-right tabular-nums text-slate-700">
                    {formatCurrency(line.unitPrice)}
                  </td>
                  <td className="td-cell text-right font-semibold tabular-nums text-slate-900">
                    {formatNumber(line.quantity)}
                  </td>
                  <td className="td-cell text-right font-semibold tabular-nums text-slate-900">
                    {formatCurrency(line.lineTotal)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              {Number(order.discountAmount || 0) > 0 && (
                <>
                  <tr className="bg-slate-50/50">
                    <td colSpan={5} className="px-4 py-2 text-right text-xs font-medium text-slate-600">
                      Tạm tính tiền hàng
                    </td>
                    <td className="px-4 py-2 text-right text-sm font-medium text-slate-800 tabular-nums">
                      {formatCurrency(order.subtotalAmount || order.totalAmount)}
                    </td>
                  </tr>
                  <tr className="bg-slate-50/50">
                    <td colSpan={5} className="px-4 py-2 text-right text-xs font-medium text-emerald-700">
                      Khuyến mại / Chiết khấu{' '}
                      {order.promotionCode && (
                        <span className="ml-1 rounded bg-emerald-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-emerald-800">
                          {order.promotionCode}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2 text-right text-sm font-semibold text-emerald-700 tabular-nums">
                      -{formatCurrency(order.discountAmount)}
                    </td>
                  </tr>
                </>
              )}
              <tr className="bg-slate-50/80">
                <td colSpan={5} className="px-4 py-3.5 text-right text-sm font-semibold text-slate-700">
                  Tổng giá trị thanh toán
                </td>
                <td className="px-4 py-3.5 text-right text-lg font-bold text-brand-700 tabular-nums">
                  {formatCurrency(order.totalAmount)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Confirm Order Dialog */}
      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleConfirmOrder}
        title="Xác nhận đơn hàng"
        message={`Xác nhận thanh toán cho đơn hàng ${order.orderCode} với tổng tiền ${formatCurrency(
          order.totalAmount
        )}?`}
        warningNote="Hệ thống sẽ trừ tồn kho ngay lập tức cho tất cả sản phẩm trong đơn, ghi lịch sử xuất bán (SALE) và đưa đơn vào thống kê doanh thu."
        confirmLabel="Xác nhận & Trừ kho"
        variant="primary"
        loading={actionLoading}
      />

      {/* Cancel Order Dialog with explicit stock-return warning */}
      <ConfirmDialog
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        onConfirm={handleCancelOrder}
        title="Hủy đơn hàng"
        message={`Bạn có chắc chắn muốn hủy đơn hàng ${order.orderCode}?`}
        warningNote={
          order.status === 'CONFIRMED'
            ? 'CÓ HOÀN KHO: Đơn hàng này đã được xác nhận trước đó. Khi hủy, hệ thống sẽ cộng trả lại toàn bộ số lượng sản phẩm vào tồn kho và ghi lịch sử hoàn kho (CANCEL_RETURN).'
            : 'KHÔNG HOÀN KHO: Đơn hàng đang ở trạng thái Chờ xác nhận (chưa từng trừ kho). Hệ thống sẽ chỉ đổi trạng thái sang Đã hủy.'
        }
        confirmLabel="Xác nhận hủy đơn"
        variant="danger"
        loading={actionLoading}
      />
    </div>
  );
}
