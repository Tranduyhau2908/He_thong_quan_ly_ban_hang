require('dotenv').config();
const bcrypt = require('bcrypt');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

function daysAgo(days, hours = 10, minutes = 0) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(hours, minutes, 0, 0);
  return d;
}

async function main() {
  console.log('Starting seed for Mini Sales Management...');

  const existingAdmin = await prisma.user.findUnique({ where: { username: 'admin' } });
  const existingOrders = await prisma.order.count();
  if (existingAdmin && existingOrders > 0) {
    console.log('Database already contains seed data. Skipping duplicate seed.');
    return;
  }

  // 1. Users
  const adminHash = await bcrypt.hash('admin123', 10);
  const staffHash = await bcrypt.hash('staff123', 10);

  const admin = await prisma.user.upsert({
    where: { username: 'admin' },
    update: {},
    create: {
      username: 'admin',
      passwordHash: adminHash,
      fullName: 'Nguyễn Minh Quản',
      role: 'ADMIN',
      isActive: true,
      monthlyKpiTarget: 10000000,
    },
  });

  const staff1 = await prisma.user.upsert({
    where: { username: 'staff1' },
    update: {},
    create: {
      username: 'staff1',
      passwordHash: staffHash,
      fullName: 'Trần Thu Hà',
      role: 'STAFF',
      isActive: true,
      monthlyKpiTarget: 5000000,
    },
  });

  const staff2 = await prisma.user.upsert({
    where: { username: 'staff2' },
    update: {},
    create: {
      username: 'staff2',
      passwordHash: staffHash,
      fullName: 'Lê Quốc Bảo',
      role: 'STAFF',
      isActive: true,
      monthlyKpiTarget: 3000000,
    },
  });

  // 2. Categories
  const categoryData = [
    { name: 'Đồ uống & Nước giải khát', description: 'Nước suối, trà đóng chai, cà phê lon, nước ngọt' },
    { name: 'Thực phẩm khô & Mì gói', description: 'Mì ăn liền, gạo, miến, gia vị cơ bản' },
    { name: 'Bánh kẹo & Đồ ăn vặt', description: 'Bánh quy, snack khoai tây, kẹo các loại' },
    { name: 'Sữa & Chế phẩm từ sữa', description: 'Sữa tươi tiệt trùng, sữa chua uống, sữa đặc' },
    { name: 'Hóa mỹ phẩm & Gia dụng', description: 'Nước rửa chén, bột giặt, khăn giấy, xà phòng' },
  ];

  const categories = {};
  for (const item of categoryData) {
    const cat = await prisma.category.upsert({
      where: { name: item.name },
      update: {},
      create: item,
    });
    categories[item.name] = cat;
  }

  // 3. Products (stock starts at 0, increased via purchase receipts below)
  const productSeeds = [
    {
      sku: 'NUOC-001',
      name: 'Nước suối Lavie 500ml',
      categoryName: 'Đồ uống & Nước giải khát',
      unit: 'Chai',
      costPrice: 3500,
      salePrice: 6000,
      imageUrl: '/products/nuoc-001.png',
      status: 'ACTIVE',
    },
    {
      sku: 'NUOC-002',
      name: 'Trà xanh Không Độ 455ml',
      categoryName: 'Đồ uống & Nước giải khát',
      unit: 'Chai',
      costPrice: 7500,
      salePrice: 12000,
      imageUrl: '/products/nuoc-002.png',
      status: 'ACTIVE',
    },
    {
      sku: 'NUOC-003',
      name: 'Cà phê sữa Highlands lon 235ml',
      categoryName: 'Đồ uống & Nước giải khát',
      unit: 'Lon',
      costPrice: 10500,
      salePrice: 15000,
      imageUrl: '/products/nuoc-003.png',
      status: 'ACTIVE',
    },
    {
      sku: 'TPK-001',
      name: 'Mì Hảo Hảo Tôm Chua Cay',
      categoryName: 'Thực phẩm khô & Mì gói',
      unit: 'Gói',
      costPrice: 3600,
      salePrice: 5000,
      imageUrl: '/products/tpk-001.jpg',
      status: 'ACTIVE',
    },
    {
      sku: 'TPK-002',
      name: 'Gạo ST25 túi 5kg',
      categoryName: 'Thực phẩm khô & Mì gói',
      unit: 'Túi',
      costPrice: 155000,
      salePrice: 185000,
      imageUrl: '/products/tpk-002.jpg',
      status: 'ACTIVE',
    },
    {
      sku: 'BANH-001',
      name: 'Bánh Oreo Vani 133g',
      categoryName: 'Bánh kẹo & Đồ ăn vặt',
      unit: 'Hộp',
      costPrice: 14000,
      salePrice: 20000,
      imageUrl: '/products/banh-001.jpg',
      status: 'ACTIVE',
    },
    {
      sku: 'BANH-002',
      name: "Khoai tây chiên Lay's Vị Tự Nhiên",
      categoryName: 'Bánh kẹo & Đồ ăn vặt',
      unit: 'Gói',
      costPrice: 15000,
      salePrice: 22000,
      imageUrl: '/products/banh-002.jpg',
      status: 'ACTIVE',
    },
    {
      sku: 'SUA-001',
      name: 'Sữa tươi Vinamilk 100% có đường lốc 4 hộp',
      categoryName: 'Sữa & Chế phẩm từ sữa',
      unit: 'Lốc',
      costPrice: 26000,
      salePrice: 34000,
      imageUrl: '/products/sua-001.jpg',
      status: 'ACTIVE',
    },
    {
      sku: 'HMP-001',
      name: 'Nước rửa chén Sunlight Chanh 750g',
      categoryName: 'Hóa mỹ phẩm & Gia dụng',
      unit: 'Chai',
      costPrice: 24000,
      salePrice: 32000,
      imageUrl: '/products/hmp-001.png',
      status: 'ACTIVE',
    },
    {
      sku: 'OLD-001',
      name: 'Kẹo cao su Cool Air Bạc Hà',
      categoryName: 'Bánh kẹo & Đồ ăn vặt',
      unit: 'Hộp',
      costPrice: 12000,
      salePrice: 18000,
      imageUrl: '/products/old-001.jpg',
      status: 'INACTIVE',
    },
  ];

  const products = {};
  for (const p of productSeeds) {
    const product = await prisma.product.upsert({
      where: { sku: p.sku },
      update: { imageUrl: p.imageUrl },
      create: {
        sku: p.sku,
        name: p.name,
        categoryId: categories[p.categoryName].id,
        unit: p.unit,
        costPrice: p.costPrice,
        salePrice: p.salePrice,
        imageUrl: p.imageUrl,
        stockQuantity: 0,
        status: p.status,
      },
    });
    products[p.sku] = product;
  }

  // 4. Suppliers
  const supplier1 = await prisma.supplier.create({
    data: {
      name: 'Công ty TNHH Phân phối Thực phẩm Sài Gòn',
      phone: '02838221100',
      email: 'kinhdoanh@thucphamsaigon.vn',
      address: '124 Nguyễn Trãi, Quận 1, TP.HCM',
    },
  });

  const supplier2 = await prisma.supplier.create({
    data: {
      name: 'Đại lý Nước giải khát Hoàng Gia',
      phone: '02839112233',
      email: 'sales@hoanggia-beverage.vn',
      address: '58 Điện Biên Phủ, Quận Bình Thạnh, TP.HCM',
    },
  });

  await prisma.supplier.create({
    data: {
      name: 'Nhà phân phối Hàng tiêu dùng Minh Phát',
      phone: '02837445566',
      email: 'lienhe@minhphat-fmcg.vn',
      address: '210 Cộng Hòa, Quận Tân Bình, TP.HCM',
    },
  });

  // 5. Customers
  const customer1 = await prisma.customer.upsert({
    where: { phone: '0901234567' },
    update: {},
    create: {
      fullName: 'Phạm Văn An',
      phone: '0901234567',
      email: 'an.pham@example.com',
      address: '15 Lê Lợi, Quận 1, TP.HCM',
      note: 'Khách quen gần cửa hàng',
    },
  });

  const customer2 = await prisma.customer.upsert({
    where: { phone: '0912345678' },
    update: {},
    create: {
      fullName: 'Nguyễn Thị Bích Ngọc',
      phone: '0912345678',
      email: 'ngoc.nguyen@example.com',
      address: '42 Hai Bà Trưng, Quận 3, TP.HCM',
      note: 'Hay mua gạo và sữa cuối tuần',
    },
  });

  const customer3 = await prisma.customer.upsert({
    where: { phone: '0987654321' },
    update: {},
    create: {
      fullName: 'Hoàng Đức Mạnh',
      phone: '0987654321',
      address: '88 Võ Văn Tần, Quận 3, TP.HCM',
    },
  });

  // Customer with 0 orders (useful to test Admin delete customer)
  await prisma.customer.upsert({
    where: { phone: '0933445566' },
    update: {},
    create: {
      fullName: 'Võ Thị Thanh Tâm',
      phone: '0933445566',
      email: 'tam.vo@example.com',
      address: '19 Pasteur, Quận 1, TP.HCM',
      note: 'Khách mới đăng ký thông tin',
    },
  });

  // Helper to record import receipt + stock update + stock transaction
  async function seedImport({ receiptCode, supplierId, userId, receiptDate, note, items }) {
    const detailRows = items.map((item) => ({
      productId: products[item.sku].id,
      quantity: item.quantity,
      importPrice: item.importPrice,
      lineTotal: item.quantity * item.importPrice,
    }));
    const totalAmount = detailRows.reduce((sum, r) => sum + r.lineTotal, 0);

    const receipt = await prisma.purchaseReceipt.create({
      data: {
        receiptCode,
        supplierId,
        userId,
        receiptDate,
        totalAmount,
        note,
        details: { create: detailRows },
      },
    });

    for (const row of detailRows) {
      const updated = await prisma.product.update({
        where: { id: row.productId },
        data: { stockQuantity: { increment: row.quantity } },
      });

      await prisma.stockTransaction.create({
        data: {
          productId: row.productId,
          transactionType: 'IMPORT',
          quantityChange: row.quantity,
          quantityAfter: updated.stockQuantity,
          reason: `Nhập kho theo phiếu ${receiptCode}`,
          receiptId: receipt.id,
          userId,
          createdAt: receiptDate,
        },
      });
    }
  }

  // 6. Purchase Receipts (initial stock)
  await seedImport({
    receiptCode: 'PN20261205-0001',
    supplierId: supplier2.id,
    userId: admin.id,
    receiptDate: daysAgo(6, 8, 30),
    note: 'Nhập đợt đầu nước giải khát tháng 12',
    items: [
      { sku: 'NUOC-001', quantity: 100, importPrice: 3500 },
      { sku: 'NUOC-002', quantity: 60, importPrice: 7500 },
      { sku: 'NUOC-003', quantity: 40, importPrice: 10500 },
    ],
  });

  await seedImport({
    receiptCode: 'PN20261206-0002',
    supplierId: supplier1.id,
    userId: staff1.id,
    receiptDate: daysAgo(5, 9, 15),
    note: 'Nhập thực phẩm khô, sữa và hàng gia dụng',
    items: [
      { sku: 'TPK-001', quantity: 120, importPrice: 3600 },
      { sku: 'TPK-002', quantity: 12, importPrice: 155000 },
      { sku: 'BANH-001', quantity: 35, importPrice: 14000 },
      { sku: 'BANH-002', quantity: 8, importPrice: 15000 },
      { sku: 'SUA-001', quantity: 30, importPrice: 26000 },
      { sku: 'HMP-001', quantity: 9, importPrice: 24000 },
    ],
  });

  // Helper to seed orders accurately with stock transitions
  async function seedOrder({
    orderCode,
    customerId,
    userId,
    orderDate,
    targetStatus,
    confirmedAt,
    cancelledAt,
    note,
    items,
  }) {
    const detailRows = items.map((item) => {
      const prod = products[item.sku];
      const costPrice = Number(prod.costPrice);
      const unitPrice = Number(prod.salePrice);
      return {
        productId: prod.id,
        quantity: item.quantity,
        costPrice,
        unitPrice,
        lineTotal: unitPrice * item.quantity,
      };
    });
    const totalAmount = detailRows.reduce((sum, r) => sum + r.lineTotal, 0);

    const order = await prisma.order.create({
      data: {
        orderCode,
        customerId,
        userId,
        status: targetStatus,
        subtotalAmount: totalAmount,
        discountAmount: 0,
        totalAmount,
        orderDate,
        confirmedAt: targetStatus === 'CONFIRMED' || (targetStatus === 'CANCELLED' && confirmedAt) ? confirmedAt : null,
        cancelledAt: targetStatus === 'CANCELLED' ? cancelledAt : null,
        note,
        orderDetails: { create: detailRows },
      },
    });

    if (targetStatus === 'CONFIRMED' || (targetStatus === 'CANCELLED' && confirmedAt)) {
      for (const row of detailRows) {
        const afterSale = await prisma.product.update({
          where: { id: row.productId },
          data: { stockQuantity: { decrement: row.quantity } },
        });
        await prisma.stockTransaction.create({
          data: {
            productId: row.productId,
            transactionType: 'SALE',
            quantityChange: -row.quantity,
            quantityAfter: afterSale.stockQuantity,
            reason: `Xuất bán theo đơn ${orderCode}`,
            orderId: order.id,
            userId,
            createdAt: confirmedAt,
          },
        });
      }
    }

    if (targetStatus === 'CANCELLED' && confirmedAt) {
      for (const row of detailRows) {
        const afterReturn = await prisma.product.update({
          where: { id: row.productId },
          data: { stockQuantity: { increment: row.quantity } },
        });
        await prisma.stockTransaction.create({
          data: {
            productId: row.productId,
            transactionType: 'CANCEL_RETURN',
            quantityChange: row.quantity,
            quantityAfter: afterReturn.stockQuantity,
            reason: `Hoàn kho do hủy đơn ${orderCode}`,
            orderId: order.id,
            userId,
            createdAt: cancelledAt,
          },
        });
      }
    }
  }

  // 7. Sample Orders across recent days
  await seedOrder({
    orderCode: 'DH20261207-0001',
    customerId: customer1.id,
    userId: staff1.id,
    orderDate: daysAgo(4, 10, 10),
    targetStatus: 'CONFIRMED',
    confirmedAt: daysAgo(4, 10, 12),
    note: 'Thanh toán tiền mặt tại quầy',
    items: [
      { sku: 'NUOC-001', quantity: 12 },
      { sku: 'TPK-001', quantity: 10 },
      { sku: 'BANH-001', quantity: 3 },
    ],
  });

  await seedOrder({
    orderCode: 'DH20261208-0002',
    customerId: customer2.id,
    userId: admin.id,
    orderDate: daysAgo(3, 15, 20),
    targetStatus: 'CONFIRMED',
    confirmedAt: daysAgo(3, 15, 22),
    note: 'Khách mua gạo và sữa gia đình',
    items: [
      { sku: 'TPK-002', quantity: 2 },
      { sku: 'SUA-001', quantity: 4 },
      { sku: 'HMP-001', quantity: 2 },
    ],
  });

  await seedOrder({
    orderCode: 'DH20261209-0003',
    customerId: null, // Khách lẻ
    userId: staff2.id,
    orderDate: daysAgo(2, 11, 5),
    targetStatus: 'CONFIRMED',
    confirmedAt: daysAgo(2, 11, 6),
    note: 'Khách lẻ mua đồ uống buổi trưa',
    items: [
      { sku: 'NUOC-002', quantity: 8 },
      { sku: 'NUOC-003', quantity: 6 },
      { sku: 'BANH-002', quantity: 3 },
    ],
  });

  await seedOrder({
    orderCode: 'DH20261210-0004',
    customerId: customer3.id,
    userId: staff1.id,
    orderDate: daysAgo(1, 14, 0),
    targetStatus: 'CONFIRMED',
    confirmedAt: daysAgo(1, 14, 3),
    note: 'Khách mua sỉ mì gói và nước suối',
    items: [
      { sku: 'TPK-001', quantity: 30 },
      { sku: 'NUOC-001', quantity: 24 },
      { sku: 'TPK-002', quantity: 3 },
    ],
  });

  // Confirmed then cancelled order (shows SALE + CANCEL_RETURN in stock history)
  await seedOrder({
    orderCode: 'DH20261210-0005',
    customerId: customer1.id,
    userId: staff1.id,
    orderDate: daysAgo(1, 16, 0),
    targetStatus: 'CANCELLED',
    confirmedAt: daysAgo(1, 16, 2),
    cancelledAt: daysAgo(1, 16, 15),
    note: 'Khách đổi ý trả lại hàng ngay tại quầy',
    items: [
      { sku: 'SUA-001', quantity: 2 },
      { sku: 'BANH-001', quantity: 2 },
    ],
  });

  // Today's confirmed order
  await seedOrder({
    orderCode: 'DH20261211-0006',
    customerId: customer2.id,
    userId: admin.id,
    orderDate: daysAgo(0, 8, 5),
    targetStatus: 'CONFIRMED',
    confirmedAt: daysAgo(0, 8, 6),
    note: 'Đơn sáng nay',
    items: [
      { sku: 'NUOC-003', quantity: 4 },
      { sku: 'SUA-001', quantity: 2 },
      { sku: 'BANH-001', quantity: 2 },
    ],
  });

  // Pending orders for immediate testing (one by staff1, one by staff2)
  await seedOrder({
    orderCode: 'DH20261211-0007',
    customerId: customer1.id,
    userId: staff1.id,
    orderDate: daysAgo(0, 8, 10),
    targetStatus: 'PENDING',
    note: 'Chờ khách kiểm tra lại số lượng tại quầy',
    items: [
      { sku: 'NUOC-002', quantity: 5 },
      { sku: 'TPK-001', quantity: 5 },
    ],
  });

  await seedOrder({
    orderCode: 'DH20261211-0008',
    customerId: null,
    userId: staff2.id,
    orderDate: daysAgo(0, 8, 12),
    targetStatus: 'PENDING',
    note: 'Khách lẻ đang thanh toán',
    items: [
      { sku: 'NUOC-001', quantity: 6 },
      { sku: 'BANH-001', quantity: 1 },
    ],
  });

  console.log('Seed completed successfully!');
  console.log('Accounts:');
  console.log('  ADMIN : admin / admin123');
  console.log('  STAFF : staff1 / staff123');
  console.log('  STAFF : staff2 / staff123');
}

main()
  .catch((err) => {
    console.error('Seed error:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
