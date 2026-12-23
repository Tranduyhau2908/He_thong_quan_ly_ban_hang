import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import {
  Banknote,
  ShoppingBag,
  TrendingUp,
  AlertTriangle,
  Calendar,
  RefreshCw,
  Download,
  Award,
} from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import { formatCurrency, formatNumber, toInputDate } from '../utils/format';
import { exportToExcelCsv } from '../utils/exportCsv';

function getPresetRange(preset) {
  const today = new Date();
  const to = toInputDate(today);
  if (preset === 'today') {
    return { fromDate: to, toDate: to };
  }
  if (preset === 'month') {
    const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
    return { fromDate: toInputDate(firstDay), toDate: to };
  }
  const start = new Date(today);
  start.setDate(start.getDate() - 6);
  return { fromDate: toInputDate(start), toDate: to };
}

export default function DashboardPage() {
  const toast = useToast();
  const [activePreset, setActivePreset] = useState('7days');
  const [range, setRange] = useState(() => getPresetRange('7days'));
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchReport = useCallback(
    async (fromDate, toDate) => {
      setLoading(true);
      try {
        const res = await api.get('/reports/revenue', {
          params: { fromDate, toDate },
        });
        setReport(res.data.data);
      } catch (err) {
        toast.error(getErrorMessage(err, 'Không thể tải báo cáo doanh thu'));
      } finally {
        setLoading(false);
      }
    },
    [toast]
  );

  useEffect(() => {
    fetchReport(range.fromDate, range.toDate);
  }, []);

  const handlePreset = (preset) => {
    const next = getPresetRange(preset);
    setActivePreset(preset);
    setRange(next);
    fetchReport(next.fromDate, next.toDate);
  };

  const handleCustomSubmit = (e) => {
    e.preventDefault();
    if (range.fromDate > range.toDate) {
      toast.error('Ngày bắt đầu phải nhỏ hơn hoặc bằng ngày kết thúc');
      return;
    }
    setActivePreset('custom');
    fetchReport(range.fromDate, range.toDate);
  };

  const handleExportReport = () => {
    if (!report) return;
    const rows = (report.dailyRevenue || []).map((day) => [
      day.date,
      day.orders,
      day.revenue,
      day.cost ?? 0,
      day.profit ?? 0,
    ]);
    rows.push([
      'TỔNG CỘNG',
      report.totalOrders,
      report.totalRevenue,
      report.totalCost ?? 0,
      report.totalGrossProfit ?? 0,
    ]);

    exportToExcelCsv(
      `bao-cao-doanh-thu-loi-nhuan_${report.fromDate}_${report.toDate}.csv`,
      ['Ngày', 'Số đơn xác nhận', 'Doanh thu (VNĐ)', 'Giá vốn (VNĐ)', 'Lợi nhuận gộp (VNĐ)'],
      rows
    );
    toast.success('Đã xuất file báo cáo Excel (.csv)');
  };

  const handleExportSales = () => {
    if (!report?.salesPerformance) return;
    const rows = report.salesPerformance.map((s) => [
      s.username,
      s.fullName,
      s.role,
      s.confirmedOrders,
      s.cancelledOrders,
      `${s.cancelRatePercent}%`,
      s.totalRevenue,
      s.totalProfit,
      s.monthlyKpiTarget,
      s.kpiProgressPercent !== null ? `${s.kpiProgressPercent}%` : 'Chưa giao KPI',
    ]);
    exportToExcelCsv(
      `nang-suat-sales_${report.fromDate}_${report.toDate}.csv`,
      [
        'Username',
        'Nhân viên',
        'Vai trò',
        'Đơn xác nhận',
        'Đơn hủy',
        'Tỷ lệ hủy',
        'Doanh thu (VNĐ)',
        'Lợi nhuận gộp (VNĐ)',
        'Chỉ tiêu KPI (VNĐ)',
        'Đạt KPI',
      ],
      rows
    );
    toast.success('Đã xuất báo cáo năng suất nhân viên ra Excel (.csv)');
  };

  const chartData = (report?.dailyRevenue || []).map((item) => ({
    ...item,
    shortDate: item.date.slice(5).split('-').reverse().join('/'),
  }));

  return (
    <div className="space-y-6">
      {/* Page Header & Date Filter */}
      <div className="flex flex-col justify-between gap-4 xl:flex-row xl:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Tổng quan doanh thu & lợi nhuận
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1">
            {[
              { id: 'today', label: 'Hôm nay' },
              { id: '7days', label: '7 ngày qua' },
              { id: 'month', label: 'Tháng này' },
            ].map((btn) => (
              <button
                key={btn.id}
                type="button"
                onClick={() => handlePreset(btn.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  activePreset === btn.id
                    ? 'bg-brand-600 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {btn.label}
              </button>
            ))}
          </div>

          <form onSubmit={handleCustomSubmit} className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs">
              <Calendar className="h-3.5 w-3.5 text-slate-400" />
              <input
                type="date"
                value={range.fromDate}
                onChange={(e) => setRange((r) => ({ ...r, fromDate: e.target.value }))}
                className="bg-transparent text-slate-700 focus:outline-none"
              />
              <span className="text-slate-400">đến</span>
              <input
                type="date"
                value={range.toDate}
                onChange={(e) => setRange((r) => ({ ...r, toDate: e.target.value }))}
                className="bg-transparent text-slate-700 focus:outline-none"
              />
            </div>
            <button type="submit" disabled={loading} className="btn-secondary py-1.5 text-xs">
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Xem
            </button>
            <button
              type="button"
              onClick={handleExportReport}
              disabled={loading || !report}
              className="btn-secondary py-1.5 text-xs"
            >
              <Download className="h-3.5 w-3.5" />
              Xuất Excel
            </button>
          </form>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="card p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-500">Tổng doanh thu</p>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-brand-600">
              <Banknote className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
            {loading ? '...' : formatCurrency(report?.totalRevenue)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Giá vốn: {loading ? '...' : formatCurrency(report?.totalCost)}
            {Number(report?.totalDiscount || 0) > 0 && (
              <span> · KM: -{formatCurrency(report.totalDiscount)}</span>
            )}
          </p>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-500">Lợi nhuận gộp</p>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
              <TrendingUp className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold tracking-tight text-blue-700 tabular-nums">
            {loading ? '...' : formatCurrency(report?.totalGrossProfit)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Biên lợi nhuận:{' '}
            <span className="font-semibold text-slate-700 tabular-nums">
              {loading ? '...' : `${report?.grossMarginPercent ?? 0}%`}
            </span>
          </p>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-500">Số đơn đã xác nhận</p>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
              <ShoppingBag className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
            {loading ? '...' : formatNumber(report?.totalOrders)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            TB/đơn: {loading ? '...' : formatCurrency(report?.averageOrderValue)}
          </p>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-500">Sản phẩm sắp hết hàng</p>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
              <AlertTriangle className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold tracking-tight text-amber-700 tabular-nums">
            {loading ? '...' : formatNumber(report?.lowStockCount)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Tồn kho ≤ {report?.lowStockThreshold ?? 10} (đang bán)
          </p>
        </div>
      </div>

      {/* Revenue & Gross Profit Chart */}
      <div className="card p-5">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Biểu đồ doanh thu & lợi nhuận gộp theo ngày
            </h2>
            <p className="text-xs text-slate-500">
              Từ {report?.fromDate || range.fromDate} đến {report?.toDate || range.toDate}
            </p>
          </div>
        </div>
        <div className="h-72 w-full">
          {loading ? (
            <div className="flex h-full items-center justify-center text-sm text-slate-400">
              Đang tải dữ liệu biểu đồ...
            </div>
          ) : chartData.length === 0 ? (
            <div className="flex h-full items-center justify-center text-sm text-slate-400">
              Không có dữ liệu trong khoảng thời gian này
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 10, right: 16, left: 8, bottom: 0 }}>
                <defs>
                  <linearGradient id="revFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0D7C66" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#0D7C66" stopOpacity={0.01} />
                  </linearGradient>
                  <linearGradient id="profitFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2563EB" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#2563EB" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="shortDate" tick={{ fontSize: 12, fill: '#64748B' }} />
                <YAxis
                  tick={{ fontSize: 12, fill: '#64748B' }}
                  tickFormatter={(v) =>
                    v >= 1000000 ? `${(v / 1000000).toFixed(1)}tr` : `${Math.round(v / 1000)}k`
                  }
                />
                <Tooltip
                  formatter={(value, name) => {
                    if (name === 'revenue') return [formatCurrency(value), 'Doanh thu'];
                    if (name === 'profit') return [formatCurrency(value), 'Lợi nhuận gộp'];
                    return [formatNumber(value), name];
                  }}
                  labelFormatter={(label) => `Ngày ${label}`}
                  contentStyle={{
                    borderRadius: '10px',
                    borderColor: '#E2E8F0',
                    fontSize: '12px',
                  }}
                />
                <Legend
                  formatter={(val) => (val === 'revenue' ? 'Doanh thu' : 'Lợi nhuận gộp')}
                  wrapperStyle={{ fontSize: '12px' }}
                />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  stroke="#0D7C66"
                  strokeWidth={2.5}
                  fill="url(#revFill)"
                />
                <Area
                  type="monotone"
                  dataKey="profit"
                  stroke="#2563EB"
                  strokeWidth={2}
                  fill="url(#profitFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Bottom 2-column grid: Top Products & Low Stock Alerts */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="card overflow-hidden xl:col-span-2">
          <div className="border-b border-slate-200 px-5 py-4">
            <h2 className="text-base font-semibold text-slate-900">Top sản phẩm bán chạy</h2>
            <p className="text-xs text-slate-500">
              Xếp hạng theo số lượng bán, doanh thu và lợi nhuận gộp
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr>
                  <th className="th-cell">Mã SKU</th>
                  <th className="th-cell">Tên sản phẩm</th>
                  <th className="th-cell text-right">SL bán</th>
                  <th className="th-cell text-right">Doanh thu</th>
                  <th className="th-cell text-right">Lợi nhuận gộp</th>
                </tr>
              </thead>
              <tbody>
                {!loading && (!report?.topProducts || report.topProducts.length === 0) ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-sm text-slate-400">
                      Chưa có sản phẩm nào bán ra trong khoảng thời gian đã chọn
                    </td>
                  </tr>
                ) : (
                  (report?.topProducts || []).map((item) => (
                    <tr key={item.productId} className="hover:bg-slate-50/70">
                      <td className="td-cell font-mono text-xs text-slate-600">{item.sku}</td>
                      <td className="td-cell font-medium text-slate-900">{item.name}</td>
                      <td className="td-cell text-right font-medium tabular-nums">
                        {formatNumber(item.totalQuantity)} {item.unit}
                      </td>
                      <td className="td-cell text-right font-semibold text-brand-700 tabular-nums">
                        {formatCurrency(item.totalRevenue)}
                      </td>
                      <td className="td-cell text-right font-semibold text-blue-700 tabular-nums">
                        {formatCurrency(item.totalProfit)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card flex flex-col overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Cảnh báo sắp hết hàng</h2>
              <p className="text-xs text-slate-500">Cần lập phiếu nhập bổ sung</p>
            </div>
            <Link
              to="/purchase-receipts"
              className="text-xs font-medium text-brand-600 hover:underline"
            >
              Nhập kho
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {!loading && (!report?.lowStockProducts || report.lowStockProducts.length === 0) ? (
              <p className="px-5 py-10 text-center text-sm text-slate-400">
                Tất cả sản phẩm đang bán đều còn đủ tồn kho.
              </p>
            ) : (
              (report?.lowStockProducts || []).map((item) => (
                <div key={item.id} className="flex items-center justify-between gap-3 px-5 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900">{item.name}</p>
                    <p className="font-mono text-xs text-slate-500">{item.sku}</p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums ${
                      item.stockQuantity === 0
                        ? 'bg-red-50 text-red-700'
                        : 'bg-amber-50 text-amber-800'
                    }`}
                  >
                    Còn {item.stockQuantity} {item.unit}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Sales Performance & KPI Section */}
      <div className="card overflow-hidden">
        <div className="flex flex-col justify-between gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
              <Award className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Năng suất & KPI Nhân viên bán hàng (Sales)
              </h2>
              <p className="text-xs text-slate-500">
                Đo doanh thu, lợi nhuận, tỷ lệ hủy đơn và tiến độ hoàn thành chỉ tiêu KPI của từng nhân sự
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link to="/users" className="btn-secondary py-1.5 text-xs">
              Cấu hình KPI
            </Link>
            <button
              type="button"
              onClick={handleExportSales}
              disabled={loading || !report?.salesPerformance?.length}
              className="btn-secondary py-1.5 text-xs"
            >
              <Download className="h-3.5 w-3.5" />
              Xuất Excel Sales
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr>
                <th className="th-cell">Nhân viên</th>
                <th className="th-cell text-right">Đơn xác nhận</th>
                <th className="th-cell text-right">Đơn hủy (Tỷ lệ)</th>
                <th className="th-cell text-right">Doanh thu</th>
                <th className="th-cell text-right">Lợi nhuận gộp</th>
                <th className="th-cell text-right">Chỉ tiêu KPI</th>
                <th className="th-cell w-48">Tiến độ KPI</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-sm text-slate-400">
                    Đang tổng hợp năng suất nhân viên...
                  </td>
                </tr>
              ) : !report?.salesPerformance || report.salesPerformance.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-sm text-slate-400">
                    Chưa có dữ liệu năng suất nhân viên
                  </td>
                </tr>
              ) : (
                report.salesPerformance.map((s) => {
                  const pct = s.kpiProgressPercent;
                  const barWidth = pct !== null ? Math.min(100, Math.max(0, pct)) : 0;
                  const barColor =
                    pct === null
                      ? 'bg-slate-300'
                      : pct >= 100
                      ? 'bg-emerald-600'
                      : pct >= 60
                      ? 'bg-blue-600'
                      : 'bg-amber-500';
                  return (
                    <tr key={s.userId} className="hover:bg-slate-50/70">
                      <td className="td-cell">
                        <p className="font-medium text-slate-900">{s.fullName}</p>
                        <p className="font-mono text-xs text-slate-500">
                          @{s.username} · {s.role}
                        </p>
                      </td>
                      <td className="td-cell text-right font-semibold tabular-nums text-slate-900">
                        {formatNumber(s.confirmedOrders)}
                      </td>
                      <td className="td-cell text-right tabular-nums">
                        <span
                          className={
                            s.cancelRatePercent >= 30
                              ? 'font-semibold text-red-600'
                              : 'text-slate-600'
                          }
                        >
                          {formatNumber(s.cancelledOrders)} ({s.cancelRatePercent}%)
                        </span>
                      </td>
                      <td className="td-cell text-right font-semibold text-brand-700 tabular-nums">
                        {formatCurrency(s.totalRevenue)}
                      </td>
                      <td className="td-cell text-right font-semibold text-blue-700 tabular-nums">
                        {formatCurrency(s.totalProfit)}
                      </td>
                      <td className="td-cell text-right tabular-nums text-slate-600">
                        {s.monthlyKpiTarget > 0 ? formatCurrency(s.monthlyKpiTarget) : 'Chưa giao'}
                      </td>
                      <td className="td-cell">
                        {pct === null ? (
                          <span className="text-xs text-slate-400">Chưa đặt chỉ tiêu</span>
                        ) : (
                          <div className="space-y-1">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-semibold tabular-nums text-slate-800">
                                {pct}%
                              </span>
                              <span className="text-[11px] text-slate-500">
                                {pct >= 100 ? 'Đạt KPI' : 'Đang tiến hành'}
                              </span>
                            </div>
                            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                              <div
                                className={`h-full rounded-full transition-all ${barColor}`}
                                style={{ width: `${barWidth}%` }}
                              />
                            </div>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
