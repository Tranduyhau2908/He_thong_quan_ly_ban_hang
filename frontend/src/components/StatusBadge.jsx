const ORDER_STATUS_MAP = {
  PENDING: { label: 'Chờ xác nhận', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  CONFIRMED: { label: 'Đã xác nhận', cls: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  CANCELLED: { label: 'Đã hủy', cls: 'bg-red-50 text-red-700 border-red-200' },
};

const PRODUCT_STATUS_MAP = {
  ACTIVE: { label: 'Đang bán', cls: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  INACTIVE: { label: 'Ngừng kinh doanh', cls: 'bg-slate-100 text-slate-600 border-slate-200' },
};

const STOCK_TYPE_MAP = {
  IMPORT: { label: 'Nhập kho', cls: 'bg-blue-50 text-blue-800 border-blue-200' },
  SALE: { label: 'Xuất bán', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  CANCEL_RETURN: { label: 'Hoàn kho hủy đơn', cls: 'bg-purple-50 text-purple-800 border-purple-200' },
  ADJUSTMENT: { label: 'Kiểm kê / Điều chỉnh', cls: 'bg-indigo-50 text-indigo-800 border-indigo-200' },
};

export function OrderStatusBadge({ status }) {
  const cfg = ORDER_STATUS_MAP[status] || { label: status, cls: 'bg-slate-100 text-slate-700 border-slate-200' };
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${cfg.cls}`}>
      {cfg.label}
    </span>
  );
}

export function ProductStatusBadge({ status }) {
  const cfg = PRODUCT_STATUS_MAP[status] || { label: status, cls: 'bg-slate-100 text-slate-700 border-slate-200' };
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${cfg.cls}`}>
      {cfg.label}
    </span>
  );
}

export function StockTypeBadge({ type }) {
  const cfg = STOCK_TYPE_MAP[type] || { label: type, cls: 'bg-slate-100 text-slate-700 border-slate-200' };
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${cfg.cls}`}>
      {cfg.label}
    </span>
  );
}
