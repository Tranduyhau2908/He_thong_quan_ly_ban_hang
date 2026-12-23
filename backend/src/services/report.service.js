const prisma = require('../config/prisma');
const env = require('../config/env');
const AppError = require('../utils/appError');
const { toNumber, roundMoney } = require('../utils/decimal');

function formatDateKey(date) {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function parseDateOnly(str) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(str || '').trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const d = new Date(year, month - 1, day);
  if (d.getFullYear() !== year || d.getMonth() !== month - 1 || d.getDate() !== day) {
    return null;
  }
  return d;
}

async function getRevenueReport(query) {
  const now = new Date();
  let startDate;
  let endDate;

  if (query.fromDate || query.toDate) {
    if (!query.fromDate || !query.toDate) {
      throw new AppError(400, 'Vui lòng cung cấp cả fromDate và toDate theo định dạng YYYY-MM-DD');
    }
    startDate = parseDateOnly(query.fromDate);
    endDate = parseDateOnly(query.toDate);
    if (!startDate || !endDate) {
      throw new AppError(400, 'Định dạng ngày không hợp lệ. Vui lòng dùng YYYY-MM-DD');
    }
  } else {
    endDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    startDate = new Date(endDate);
    startDate.setDate(startDate.getDate() - 6);
  }

  if (startDate > endDate) {
    throw new AppError(400, 'Ngày bắt đầu (fromDate) phải nhỏ hơn hoặc bằng ngày kết thúc (toDate)');
  }

  const startBoundary = new Date(
    startDate.getFullYear(),
    startDate.getMonth(),
    startDate.getDate(),
    0,
    0,
    0,
    0
  );
  const endBoundary = new Date(
    endDate.getFullYear(),
    endDate.getMonth(),
    endDate.getDate(),
    23,
    59,
    59,
    999
  );

  // BR11: Revenue only from CONFIRMED orders filtered by confirmedAt
  const [confirmedOrders, cancelledOrders, allUsers, lowStockProducts] = await Promise.all([
    prisma.order.findMany({
      where: {
        status: 'CONFIRMED',
        confirmedAt: {
          gte: startBoundary,
          lte: endBoundary,
        },
      },
      include: {
        user: {
          select: { id: true, username: true, fullName: true, role: true, monthlyKpiTarget: true },
        },
        orderDetails: {
          include: {
            product: {
              select: { id: true, sku: true, name: true, unit: true, costPrice: true },
            },
          },
        },
      },
      orderBy: { confirmedAt: 'asc' },
    }),
    prisma.order.findMany({
      where: {
        status: 'CANCELLED',
        cancelledAt: {
          gte: startBoundary,
          lte: endBoundary,
        },
      },
      select: { id: true, userId: true },
    }),
    prisma.user.findMany({
      where: { isActive: true },
      select: {
        id: true,
        username: true,
        fullName: true,
        role: true,
        monthlyKpiTarget: true,
      },
      orderBy: { id: 'asc' },
    }),
    prisma.product.findMany({
      where: {
        status: 'ACTIVE',
        stockQuantity: { lte: env.lowStockThreshold },
      },
      select: {
        id: true,
        sku: true,
        name: true,
        unit: true,
        stockQuantity: true,
      },
      orderBy: [{ stockQuantity: 'asc' }, { name: 'asc' }],
    }),
  ]);

  let totalRevenue = 0;
  let totalDiscount = 0;
  let totalCost = 0;
  const totalOrders = confirmedOrders.length;

  const dailyMap = new Map();
  const dayDiff = Math.round((endDate - startDate) / (24 * 60 * 60 * 1000));
  if (dayDiff <= 366) {
    const cursor = new Date(startDate);
    while (cursor <= endDate) {
      const key = formatDateKey(cursor);
      dailyMap.set(key, { date: key, revenue: 0, cost: 0, profit: 0, discount: 0, orders: 0 });
      cursor.setDate(cursor.getDate() + 1);
    }
  }

  const productStatsMap = new Map();
  const salesMap = new Map();

  for (const u of allUsers) {
    salesMap.set(u.id, {
      userId: u.id,
      username: u.username,
      fullName: u.fullName,
      role: u.role,
      monthlyKpiTarget: toNumber(u.monthlyKpiTarget),
      confirmedOrders: 0,
      cancelledOrders: 0,
      totalRevenue: 0,
      totalDiscount: 0,
      totalProfit: 0,
    });
  }

  for (const order of confirmedOrders) {
    const orderAmount = toNumber(order.totalAmount);
    const orderDiscount = toNumber(order.discountAmount);
    totalRevenue = roundMoney(totalRevenue + orderAmount);
    totalDiscount = roundMoney(totalDiscount + orderDiscount);

    let orderCost = 0;

    for (const detail of order.orderDetails) {
      const pid = detail.productId;
      const lineRevenue = toNumber(detail.lineTotal);
      const unitCost =
        toNumber(detail.costPrice) > 0
          ? toNumber(detail.costPrice)
          : toNumber(detail.product?.costPrice);
      const lineCost = roundMoney(unitCost * detail.quantity);
      const lineProfit = roundMoney(lineRevenue - lineCost);
      orderCost = roundMoney(orderCost + lineCost);

      if (!productStatsMap.has(pid)) {
        productStatsMap.set(pid, {
          productId: pid,
          sku: detail.product.sku,
          name: detail.product.name,
          unit: detail.product.unit,
          totalQuantity: 0,
          totalRevenue: 0,
          totalCost: 0,
          totalProfit: 0,
        });
      }
      const stat = productStatsMap.get(pid);
      stat.totalQuantity += detail.quantity;
      stat.totalRevenue = roundMoney(stat.totalRevenue + lineRevenue);
      stat.totalCost = roundMoney(stat.totalCost + lineCost);
      stat.totalProfit = roundMoney(stat.totalProfit + lineProfit);
    }

    totalCost = roundMoney(totalCost + orderCost);
    const orderProfit = roundMoney(orderAmount - orderCost);

    const dateKey = formatDateKey(new Date(order.confirmedAt));
    if (!dailyMap.has(dateKey)) {
      dailyMap.set(dateKey, { date: dateKey, revenue: 0, cost: 0, profit: 0, discount: 0, orders: 0 });
    }
    const dayEntry = dailyMap.get(dateKey);
    dayEntry.revenue = roundMoney(dayEntry.revenue + orderAmount);
    dayEntry.cost = roundMoney(dayEntry.cost + orderCost);
    dayEntry.profit = roundMoney(dayEntry.profit + orderProfit);
    dayEntry.discount = roundMoney(dayEntry.discount + orderDiscount);
    dayEntry.orders += 1;

    // Aggregate per-salesperson performance
    if (!salesMap.has(order.userId)) {
      salesMap.set(order.userId, {
        userId: order.userId,
        username: order.user?.username || `user_${order.userId}`,
        fullName: order.user?.fullName || 'Nhân sự đã khóa',
        role: order.user?.role || 'STAFF',
        monthlyKpiTarget: toNumber(order.user?.monthlyKpiTarget),
        confirmedOrders: 0,
        cancelledOrders: 0,
        totalRevenue: 0,
        totalDiscount: 0,
        totalProfit: 0,
      });
    }
    const seller = salesMap.get(order.userId);
    seller.confirmedOrders += 1;
    seller.totalRevenue = roundMoney(seller.totalRevenue + orderAmount);
    seller.totalDiscount = roundMoney(seller.totalDiscount + orderDiscount);
    seller.totalProfit = roundMoney(seller.totalProfit + orderProfit);
  }

  for (const cOrd of cancelledOrders) {
    if (salesMap.has(cOrd.userId)) {
      salesMap.get(cOrd.userId).cancelledOrders += 1;
    }
  }

  const totalGrossProfit = roundMoney(totalRevenue - totalCost);
  const grossMarginPercent =
    totalRevenue > 0 ? roundMoney((totalGrossProfit / totalRevenue) * 100) : 0;
  const averageOrderValue = totalOrders > 0 ? roundMoney(totalRevenue / totalOrders) : 0;

  const dailyRevenue = Array.from(dailyMap.values()).sort((a, b) =>
    a.date.localeCompare(b.date)
  );

  const topProducts = Array.from(productStatsMap.values())
    .map((p) => ({
      ...p,
      marginPercent: p.totalRevenue > 0 ? roundMoney((p.totalProfit / p.totalRevenue) * 100) : 0,
    }))
    .sort((a, b) => b.totalQuantity - a.totalQuantity || b.totalRevenue - a.totalRevenue)
    .slice(0, 10);

  const salesPerformance = Array.from(salesMap.values())
    .map((s) => {
      const totalHandled = s.confirmedOrders + s.cancelledOrders;
      const cancelRatePercent =
        totalHandled > 0 ? roundMoney((s.cancelledOrders / totalHandled) * 100) : 0;
      const avgOrder =
        s.confirmedOrders > 0 ? roundMoney(s.totalRevenue / s.confirmedOrders) : 0;
      const kpiProgressPercent =
        s.monthlyKpiTarget > 0
          ? roundMoney((s.totalRevenue / s.monthlyKpiTarget) * 100)
          : null;
      return {
        ...s,
        averageOrderValue: avgOrder,
        cancelRatePercent,
        kpiProgressPercent,
      };
    })
    .sort((a, b) => b.totalRevenue - a.totalRevenue || b.confirmedOrders - a.confirmedOrders);

  return {
    fromDate: formatDateKey(startDate),
    toDate: formatDateKey(endDate),
    totalRevenue,
    totalDiscount,
    totalCost,
    totalGrossProfit,
    grossMarginPercent,
    totalOrders,
    averageOrderValue,
    lowStockThreshold: env.lowStockThreshold,
    lowStockCount: lowStockProducts.length,
    lowStockProducts,
    dailyRevenue,
    topProducts,
    salesPerformance,
  };
}

module.exports = {
  getRevenueReport,
};
