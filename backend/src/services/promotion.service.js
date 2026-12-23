const prisma = require('../config/prisma');
const AppError = require('../utils/appError');
const { parsePagination, buildPaginationMeta } = require('../utils/pagination');
const { toNumber, roundMoney } = require('../utils/decimal');

function computePromotionDiscount(promo, subtotalAmount) {
  const subtotal = roundMoney(Number(subtotalAmount || 0));
  const value = toNumber(promo.discountValue);

  let discount = 0;
  if (promo.discountType === 'PERCENT') {
    discount = roundMoney((subtotal * value) / 100);
    if (promo.maxDiscountAmount !== null && promo.maxDiscountAmount !== undefined) {
      discount = Math.min(discount, toNumber(promo.maxDiscountAmount));
    }
  } else {
    discount = roundMoney(value);
  }

  return Math.min(roundMoney(discount), subtotal);
}

function assertPromotionApplicable(promo, subtotalAmount, now = new Date()) {
  if (!promo) {
    throw new AppError(404, 'Mã khuyến mại không tồn tại');
  }
  if (!promo.isActive) {
    throw new AppError(400, `Mã khuyến mại "${promo.code}" đang tạm ngưng hoạt động`);
  }
  if (now < new Date(promo.startDate)) {
    throw new AppError(400, `Mã khuyến mại "${promo.code}" chưa đến thời gian áp dụng`);
  }
  if (now > new Date(promo.endDate)) {
    throw new AppError(400, `Mã khuyến mại "${promo.code}" đã hết hạn sử dụng`);
  }
  if (promo.usageLimit !== null && promo.usedCount >= promo.usageLimit) {
    throw new AppError(409, `Mã khuyến mại "${promo.code}" đã hết lượt sử dụng`);
  }
  const minAmount = toNumber(promo.minOrderAmount);
  if (Number(subtotalAmount) < minAmount) {
    throw new AppError(
      400,
      `Đơn hàng tối thiểu ${minAmount.toLocaleString('vi-VN')} ₫ mới áp dụng được mã "${promo.code}"`
    );
  }
}

async function listPromotions(query) {
  const where = {};

  if (query.search && query.search.trim()) {
    const keyword = query.search.trim();
    where.OR = [
      { code: { contains: keyword } },
      { name: { contains: keyword } },
    ];
  }

  if (query.isActive !== undefined && query.isActive !== '') {
    where.isActive = query.isActive === 'true' || query.isActive === true;
  }

  if (query.activeOnly === 'true') {
    const now = new Date();
    where.isActive = true;
    where.startDate = { lte: now };
    where.endDate = { gte: now };

    const items = await prisma.promotion.findMany({
      where,
      orderBy: [{ discountType: 'asc' }, { discountValue: 'desc' }],
    });

    const usable = items.filter(
      (p) => p.usageLimit === null || p.usedCount < p.usageLimit
    );

    return {
      items: usable,
      pagination: buildPaginationMeta(usable.length, 1, Math.max(usable.length, 1)),
    };
  }

  const { page, limit, skip } = parsePagination(query, 10);

  const [items, total] = await Promise.all([
    prisma.promotion.findMany({
      where,
      include: {
        _count: { select: { orders: true } },
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip,
      take: limit,
    }),
    prisma.promotion.count({ where }),
  ]);

  return {
    items,
    pagination: buildPaginationMeta(total, page, limit),
  };
}

async function validatePromotionCode({ code, subtotalAmount }) {
  const normalized = String(code || '').trim().toUpperCase();
  const promo = await prisma.promotion.findUnique({ where: { code: normalized } });

  assertPromotionApplicable(promo, subtotalAmount);

  const discountAmount = computePromotionDiscount(promo, subtotalAmount);
  const finalAmount = roundMoney(Number(subtotalAmount) - discountAmount);

  return {
    promotion: promo,
    subtotalAmount: roundMoney(Number(subtotalAmount)),
    discountAmount,
    finalAmount,
  };
}

async function createPromotion(data) {
  const code = data.code.trim().toUpperCase();
  const existing = await prisma.promotion.findUnique({ where: { code } });
  if (existing) {
    throw new AppError(409, `Mã khuyến mại "${code}" đã tồn tại`);
  }

  const startDate = new Date(data.startDate);
  const endDate = new Date(data.endDate);
  if (startDate > endDate) {
    throw new AppError(400, 'Ngày bắt đầu phải nhỏ hơn hoặc bằng ngày kết thúc');
  }

  const discountValue = roundMoney(Number(data.discountValue));
  if (data.discountType === 'PERCENT' && discountValue > 100) {
    throw new AppError(400, 'Phần trăm giảm giá không được vượt quá 100%');
  }

  return prisma.promotion.create({
    data: {
      code,
      name: data.name.trim(),
      discountType: data.discountType,
      discountValue,
      minOrderAmount: roundMoney(Number(data.minOrderAmount || 0)),
      maxDiscountAmount:
        data.maxDiscountAmount !== undefined &&
        data.maxDiscountAmount !== null &&
        data.maxDiscountAmount !== ''
          ? roundMoney(Number(data.maxDiscountAmount))
          : null,
      startDate,
      endDate,
      usageLimit:
        data.usageLimit !== undefined && data.usageLimit !== null && data.usageLimit !== ''
          ? Number(data.usageLimit)
          : null,
      isActive: data.isActive !== undefined ? Boolean(data.isActive) : true,
    },
  });
}

async function updatePromotion(id, data) {
  const existing = await prisma.promotion.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError(404, 'Không tìm thấy chương trình khuyến mại');
  }

  const code = data.code !== undefined ? data.code.trim().toUpperCase() : existing.code;
  if (code !== existing.code) {
    const duplicate = await prisma.promotion.findFirst({ where: { code, NOT: { id } } });
    if (duplicate) {
      throw new AppError(409, `Mã khuyến mại "${code}" đã tồn tại`);
    }
  }

  const startDate = data.startDate !== undefined ? new Date(data.startDate) : existing.startDate;
  const endDate = data.endDate !== undefined ? new Date(data.endDate) : existing.endDate;
  if (startDate > endDate) {
    throw new AppError(400, 'Ngày bắt đầu phải nhỏ hơn hoặc bằng ngày kết thúc');
  }

  const discountType = data.discountType || existing.discountType;
  const discountValue =
    data.discountValue !== undefined
      ? roundMoney(Number(data.discountValue))
      : toNumber(existing.discountValue);

  if (discountType === 'PERCENT' && discountValue > 100) {
    throw new AppError(400, 'Phần trăm giảm giá không được vượt quá 100%');
  }

  return prisma.promotion.update({
    where: { id },
    data: {
      code,
      name: data.name !== undefined ? data.name.trim() : existing.name,
      discountType,
      discountValue,
      minOrderAmount:
        data.minOrderAmount !== undefined
          ? roundMoney(Number(data.minOrderAmount))
          : existing.minOrderAmount,
      maxDiscountAmount:
        data.maxDiscountAmount !== undefined
          ? data.maxDiscountAmount === '' || data.maxDiscountAmount === null
            ? null
            : roundMoney(Number(data.maxDiscountAmount))
          : existing.maxDiscountAmount,
      startDate,
      endDate,
      usageLimit:
        data.usageLimit !== undefined
          ? data.usageLimit === '' || data.usageLimit === null
            ? null
            : Number(data.usageLimit)
          : existing.usageLimit,
      isActive: data.isActive !== undefined ? Boolean(data.isActive) : existing.isActive,
    },
  });
}

async function updatePromotionStatus(id, isActive) {
  const existing = await prisma.promotion.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError(404, 'Không tìm thấy chương trình khuyến mại');
  }

  return prisma.promotion.update({
    where: { id },
    data: { isActive: Boolean(isActive) },
  });
}

module.exports = {
  computePromotionDiscount,
  assertPromotionApplicable,
  listPromotions,
  validatePromotionCode,
  createPromotion,
  updatePromotion,
  updatePromotionStatus,
};
