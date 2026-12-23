import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search, Eye, ShoppingCart } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatCurrency, formatDateTime } from '../utils/format';
import Pagination from '../components/Pagination';
import { OrderStatusBadge } from '../components/StatusBadge';
import EmptyState from '../components/EmptyState';

export default function OrdersPage() {
  const { isStaff } = useAuth();
  const toast = useToast();

  const [orders, setOrders] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [filters, setFilters] = useState({
    search: '',
    status: '',
    fromDate: '',
    toDate: '',
  });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/orders', {
        params: {
          page,
          limit: 10,
          search: filters.search.trim() || undefined,
          status: filters.status || undefined,
          fromDate: filters.fromDate || undefined,
          toDate: filters.toDate || undefined,
        },
      });
      setOrders(res.data.data);
      setPagination(res.data.pagination);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Không thể tải danh sách đơn hàng'));
    } finally {
      setLoading(false);
    }
  }, [page, filters, toast]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const resetFilters = () => {
    setFilters({ search: '', status: '', fromDate: '', toDate: '' });
    setPage(1);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Quản lý đơn hàng</h1>
        </div>
        <Link to="/orders/create" className="btn-primary">
          <Plus className="h-4 w-4" />
          Tạo đơn mới
        </Link>
      </div>

      <div className="card overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 p-4">
          <div className="relative min-w-[220px] flex-1 max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={filters.search}
              onChange={(e) => {
                setFilters((f) => ({ ...f, search: e.target.value }));
                setPage(1);
              }}
              placeholder="Mã đơn, tên hoặc SĐT khách..."
              className="input-base pl-9"
            />
          </div>

          <select
            value={filters.status}
            onChange={(e) => {
              setFilters((f) => ({ ...f, status: e.target.value }));
              setPage(1);
            }}
            className="input-base w-auto min-w-[160px]"
          >
            <option value="">Tất cả trạng thái</option>
            <option value="PENDING">Chờ xác nhận</option>
            <option value="CONFIRMED">Đã xác nhận</option>
            <option value="CANCELLED">Đã hủy</option>
          </select>

          <div className="flex items-center gap-2 text-xs text-slate-500">
            <input
              type="date"
              value={filters.fromDate}
              onChange={(e) => {
                setFilters((f) => ({ ...f, fromDate: e.target.value }));
                setPage(1);
              }}
              className="input-base w-auto py-1.5 text-xs"
            />
            <span>đến</span>
            <input
              type="date"
              value={filters.toDate}
              onChange={(e) => {
                setFilters((f) => ({ ...f, toDate: e.target.value }));
                setPage(1);
              }}
              className="input-base w-auto py-1.5 text-xs"
            />
          </div>

          {(filters.search || filters.status || filters.fromDate || filters.toDate) && (
            <button type="button" onClick={resetFilters} className="btn-secondary py-1.5 text-xs">
              Xóa lọc
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr>
                <th className="th-cell">Mã đơn hàng</th>
                <th className="th-cell">Khách hàng</th>
                <th className="th-cell">Người lập</th>
                <th className="th-cell">Ngày lập</th>
                <th className="th-cell">Trạng thái</th>
                <th className="th-cell text-right">Tổng tiền</th>
                <th className="th-cell text-right">Chi tiết</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-sm text-slate-400">
                    Đang tải danh sách đơn hàng...
                  </td>
                </tr>
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan={7}>
                    <EmptyState
                      icon={ShoppingCart}
                      title="Không có đơn hàng nào"
                      description="Bắt đầu bán hàng bằng cách tạo đơn hàng mới tại quầy."
                      action={
                        <Link to="/orders/create" className="btn-primary text-xs">
                          <Plus className="h-4 w-4" />
                          Tạo đơn ngay
                        </Link>
                      }
                    />
                  </td>
                </tr>
              ) : (
                orders.map((ord) => (
                  <tr key={ord.id} className="hover:bg-slate-50/70">
                    <td className="td-cell font-mono text-xs font-semibold text-brand-700">
                      <Link to={`/orders/${ord.id}`} className="hover:underline">
                        {ord.orderCode}
                      </Link>
                    </td>
                    <td className="td-cell">
                      {ord.customer ? (
                        <div>
                          <p className="font-medium text-slate-900">{ord.customer.fullName}</p>
                          {ord.customer.phone && (
                            <p className="font-mono text-xs text-slate-500">{ord.customer.phone}</p>
                          )}
                        </div>
                      ) : (
                        <span className="text-slate-500">Khách lẻ</span>
                      )}
                    </td>
                    <td className="td-cell text-slate-600">{ord.user?.fullName}</td>
                    <td className="td-cell text-xs text-slate-600">
                      {formatDateTime(ord.orderDate)}
                    </td>
                    <td className="td-cell">
                      <OrderStatusBadge status={ord.status} />
                    </td>
                    <td className="td-cell text-right font-semibold tabular-nums text-slate-900">
                      {formatCurrency(ord.totalAmount)}
                    </td>
                    <td className="td-cell text-right">
                      <Link
                        to={`/orders/${ord.id}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Xem
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <Pagination pagination={pagination} onPageChange={setPage} />
      </div>
    </div>
  );
}
