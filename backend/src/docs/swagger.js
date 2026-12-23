const swaggerSpec = {
  openapi: '3.0.3',
  info: {
    title: 'HỆ THỐNG QUẢN LÝ BÁN HÀNG',
    version: '1.2.0',
    description:
      'Tài liệu OpenAPI (Swagger) cho hệ thống Quản lý Bán hàng (Node.js + Express + Prisma + MySQL 8.0).\n\n'

  },
  servers: [
    {
      url: 'http://localhost:5000/api',
      description: 'Local Development Server',
    },
  ],
  tags: [
    { name: 'Health', description: 'Kiểm tra trạng thái máy chủ' },
    { name: 'Auth', description: 'Đăng nhập, lấy thông tin phiên và tự đổi mật khẩu' },
    { name: 'Users', description: 'Quản lý tài khoản & KPI Sales (Chỉ ADMIN)' },
    { name: 'Categories', description: 'Quản lý danh mục sản phẩm' },
    { name: 'Products', description: 'Quản lý & tra cứu sản phẩm (không cho sửa tay tồn kho)' },
    { name: 'Customers', description: 'Quản lý khách hàng & lịch sử mua hàng' },
    { name: 'Promotions', description: 'Quản lý mã khuyến mại & kiểm tra áp dụng' },
    { name: 'Orders', description: 'Tạo đơn, xác nhận trừ kho, hủy đơn hoàn kho & tra cứu' },
    { name: 'Suppliers', description: 'Quản lý nhà cung cấp' },
    { name: 'Purchase Receipts', description: 'Lập & tra cứu phiếu nhập kho (bất biến sau khi lưu)' },
    { name: 'Stock Transactions', description: 'Lịch sử biến động kho & kiểm kê điều chỉnh (ADJUSTMENT)' },
    { name: 'Reports', description: 'Thống kê doanh thu, lợi nhuận gộp & năng suất Sales (Chỉ ADMIN)' },
    { name: 'Storefront (Public)', description: 'API công khai cho khách hàng mua sắm trực tuyến (/shop)' },
    { name: 'Chat (Socket.IO & REST)', description: 'Trò chuyện thời gian thực giữa khách hàng và nhân viên bán hàng' },
  ],
  components: {
    securitySchemes: {
      BearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Nhập JWT token nhận được từ POST /api/auth/login (không cần gõ chữ Bearer)',
      },
    },
    parameters: {
      IdPath: {
        name: 'id',
        in: 'path',
        required: true,
        schema: { type: 'integer', minimum: 1 },
        description: 'ID bản ghi (số nguyên dương)',
      },
      PageQuery: {
        name: 'page',
        in: 'query',
        schema: { type: 'integer', default: 1, minimum: 1 },
        description: 'Số trang hiện tại',
      },
      LimitQuery: {
        name: 'limit',
        in: 'query',
        schema: { type: 'integer', default: 10, minimum: 1, maximum: 100 },
        description: 'Số bản ghi mỗi trang',
      },
      SearchQuery: {
        name: 'search',
        in: 'query',
        schema: { type: 'string' },
        description: 'Từ khóa tìm kiếm',
      },
    },
    schemas: {
      PaginationMeta: {
        type: 'object',
        properties: {
          total: { type: 'integer', example: 25 },
          page: { type: 'integer', example: 1 },
          limit: { type: 'integer', example: 10 },
          totalPages: { type: 'integer', example: 3 },
        },
      },
      ErrorResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: false },
          message: { type: 'string', example: 'Thông báo lỗi chi tiết' },
          errors: {
            type: 'array',
            items: { type: 'string' },
          },
        },
      },
      LoginRequest: {
        type: 'object',
        required: ['username', 'password'],
        properties: {
          username: { type: 'string', example: 'admin' },
          password: { type: 'string', example: 'admin123' },
        },
      },
      ChangePasswordRequest: {
        type: 'object',
        required: ['currentPassword', 'newPassword'],
        properties: {
          currentPassword: { type: 'string', example: 'admin123' },
          newPassword: { type: 'string', minLength: 6, example: 'newpass123' },
        },
      },
      UserCreateRequest: {
        type: 'object',
        required: ['username', 'password', 'fullName'],
        properties: {
          username: { type: 'string', example: 'staff3' },
          password: { type: 'string', minLength: 6, example: 'staff123' },
          fullName: { type: 'string', example: 'Phạm Minh Khoa' },
          role: { type: 'string', enum: ['ADMIN', 'STAFF'], default: 'STAFF' },
          monthlyKpiTarget: { type: 'number', minimum: 0, example: 5000000 },
          isActive: { type: 'boolean', default: true },
        },
      },
      UserUpdateRequest: {
        type: 'object',
        properties: {
          fullName: { type: 'string', example: 'Trần Thu Hà' },
          role: { type: 'string', enum: ['ADMIN', 'STAFF'] },
          monthlyKpiTarget: { type: 'number', minimum: 0, example: 6000000 },
          isActive: { type: 'boolean' },
        },
      },
      CategoryRequest: {
        type: 'object',
        required: ['name'],
        properties: {
          name: { type: 'string', example: 'Đồ uống đóng chai' },
          description: { type: 'string', nullable: true, example: 'Nước suối, trà, nước ngọt' },
        },
      },
      ProductRequest: {
        type: 'object',
        required: ['sku', 'name', 'categoryId', 'unit', 'costPrice', 'salePrice'],
        properties: {
          sku: { type: 'string', example: 'NUOC-010' },
          name: { type: 'string', example: 'Nước khoáng Aquafina 500ml' },
          categoryId: { type: 'integer', example: 1 },
          unit: { type: 'string', example: 'Chai' },
          costPrice: { type: 'number', minimum: 0, example: 3500 },
          salePrice: { type: 'number', minimum: 0, example: 6000 },
          imageUrl: { type: 'string', nullable: true, example: '/uploads/products/product-demo.jpg' },
          status: { type: 'string', enum: ['ACTIVE', 'INACTIVE'], default: 'ACTIVE' },
        },
      },
      CustomerRequest: {
        type: 'object',
        required: ['fullName'],
        properties: {
          fullName: { type: 'string', example: 'Nguyễn Văn Minh' },
          phone: { type: 'string', nullable: true, example: '0909888777' },
          email: { type: 'string', nullable: true, example: 'minh@example.com' },
          address: { type: 'string', nullable: true, example: '25 Lý Tự Trọng, Quận 1' },
          note: { type: 'string', nullable: true, example: 'Khách quen' },
        },
      },
      PromotionRequest: {
        type: 'object',
        required: ['code', 'name', 'discountType', 'discountValue', 'startDate', 'endDate'],
        properties: {
          code: { type: 'string', example: 'SUMMER15' },
          name: { type: 'string', example: 'Ưu đãi mùa hè giảm 15%' },
          discountType: { type: 'string', enum: ['PERCENT', 'FIXED'], example: 'PERCENT' },
          discountValue: { type: 'number', example: 15 },
          minOrderAmount: { type: 'number', default: 0, example: 100000 },
          maxDiscountAmount: { type: 'number', nullable: true, example: 50000 },
          startDate: { type: 'string', format: 'date-time', example: '2026-01-01T00:00:00' },
          endDate: { type: 'string', format: 'date-time', example: '2027-12-31T23:59:59' },
          usageLimit: { type: 'integer', nullable: true, example: 100 },
          isActive: { type: 'boolean', default: true },
        },
      },
      OrderCreateRequest: {
        type: 'object',
        required: ['items'],
        properties: {
          customerId: { type: 'integer', nullable: true, example: 1, description: 'NULL nếu là khách lẻ' },
          paymentMethod: { type: 'string', enum: ['CASH', 'COD', 'VIETQR'], default: 'CASH', example: 'VIETQR' },
          promotionCode: { type: 'string', nullable: true, example: 'GIAM10', description: 'Mã khuyến mại (không dùng cùng manualDiscountPercent)' },
          manualDiscountPercent: { type: 'number', minimum: 0, maximum: 100, example: 0, description: 'Chiết khấu trực tiếp % (STAFF tối đa 10%)' },
          note: { type: 'string', nullable: true, example: 'Khách trả tiền mặt tại quầy' },
          items: {
            type: 'array',
            minItems: 1,
            items: {
              type: 'object',
              required: ['productId', 'quantity'],
              properties: {
                productId: { type: 'integer', example: 1 },
                quantity: { type: 'integer', minimum: 1, example: 2 },
              },
            },
          },
        },
      },
      SupplierRequest: {
        type: 'object',
        required: ['name'],
        properties: {
          name: { type: 'string', example: 'Công ty Phân phối Thành Công' },
          phone: { type: 'string', nullable: true, example: '02838889999' },
          email: { type: 'string', nullable: true, example: 'sales@thanhcong.vn' },
          address: { type: 'string', nullable: true, example: '99 Điện Biên Phủ, TP.HCM' },
        },
      },
      PurchaseReceiptCreateRequest: {
        type: 'object',
        required: ['supplierId', 'items'],
        properties: {
          supplierId: { type: 'integer', example: 1 },
          note: { type: 'string', nullable: true, example: 'Nhập hàng bổ sung cuối tuần' },
          items: {
            type: 'array',
            minItems: 1,
            items: {
              type: 'object',
              required: ['productId', 'quantity', 'importPrice'],
              properties: {
                productId: { type: 'integer', example: 1 },
                quantity: { type: 'integer', minimum: 1, example: 20 },
                importPrice: { type: 'number', minimum: 0, example: 3500 },
              },
            },
          },
        },
      },
      StockAdjustRequest: {
        type: 'object',
        required: ['productId', 'actualQuantity', 'reason'],
        properties: {
          productId: { type: 'integer', example: 1 },
          actualQuantity: { type: 'integer', minimum: 0, example: 45 },
          reason: { type: 'string', minLength: 3, example: 'Kiểm kê định kỳ phát hiện vỡ 2 chai' },
        },
      },
    },
    responses: {
      Unauthorized: {
        description: '401 — Chưa đăng nhập, token không hợp lệ/hết hạn hoặc tài khoản bị khóa',
        content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
      },
      Forbidden: {
        description: '403 — Không đủ quyền thực hiện thao tác (RBAC)',
        content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
      },
      BadRequest: {
        description: '400 — Dữ liệu đầu vào hoặc quy tắc nghiệp vụ không hợp lệ',
        content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
      },
      NotFound: {
        description: '404 — Không tìm thấy tài nguyên',
        content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
      },
      Conflict: {
        description: '409 — Xung đột dữ liệu (trùng khóa, hết tồn kho, hủy lặp, đã phát sinh giao dịch)',
        content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
      },
    },
  },
  security: [{ BearerAuth: [] }],
  paths: {
    '/health': {
      get: {
        tags: ['Health'],
        summary: 'Kiểm tra trạng thái hoạt động của API',
        security: [],
        responses: {
          200: { description: 'API đang hoạt động bình thường' },
        },
      },
    },

    // ==================== AUTH ====================
    '/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Đăng nhập hệ thống (cấp JWT)',
        description:
          'So khớp mật khẩu bằng `bcrypt`. Nếu sai tài khoản, sai mật khẩu hoặc `is_active = false` đều trả `401` với thông báo chung.',
        security: [],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/LoginRequest' } } },
        },
        responses: {
          200: { description: 'Đăng nhập thành công, trả về token JWT và thông tin user' },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
        },
      },
    },
    '/auth/me': {
      get: {
        tags: ['Auth'],
        summary: 'Lấy thông tin người dùng hiện tại từ JWT',
        responses: {
          200: { description: 'Thông tin tài khoản đang đăng nhập' },
          401: { $ref: '#/components/responses/Unauthorized' },
        },
      },
    },
    '/auth/change-password': {
      patch: {
        tags: ['Auth'],
        summary: 'Người dùng tự đổi mật khẩu cá nhân (ADMIN & STAFF)',
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/ChangePasswordRequest' } } },
        },
        responses: {
          200: { description: 'Đổi mật khẩu thành công' },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
        },
      },
    },

    // ==================== USERS ====================
    '/users': {
      get: {
        tags: ['Users'],
        summary: 'Danh sách tài khoản nhân sự (Chỉ ADMIN)',
        parameters: [
          { $ref: '#/components/parameters/PageQuery' },
          { $ref: '#/components/parameters/LimitQuery' },
          { $ref: '#/components/parameters/SearchQuery' },
          { name: 'role', in: 'query', schema: { type: 'string', enum: ['ADMIN', 'STAFF'] } },
          { name: 'isActive', in: 'query', schema: { type: 'boolean' } },
        ],
        responses: {
          200: { description: 'Danh sách tài khoản kèm phân trang' },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
        },
      },
      post: {
        tags: ['Users'],
        summary: 'Tạo tài khoản mới (Chỉ ADMIN)',
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/UserCreateRequest' } } },
        },
        responses: {
          201: { description: 'Tạo tài khoản thành công' },
          400: { $ref: '#/components/responses/BadRequest' },
          403: { $ref: '#/components/responses/Forbidden' },
          409: { $ref: '#/components/responses/Conflict' },
        },
      },
    },
    '/users/{id}': {
      get: {
        tags: ['Users'],
        summary: 'Chi tiết tài khoản (Chỉ ADMIN)',
        parameters: [{ $ref: '#/components/parameters/IdPath' }],
        responses: {
          200: { description: 'Thông tin tài khoản' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
      put: {
        tags: ['Users'],
        summary: 'Cập nhật họ tên, vai trò, KPI tháng (Chỉ ADMIN)',
        parameters: [{ $ref: '#/components/parameters/IdPath' }],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/UserUpdateRequest' } } },
        },
        responses: {
          200: { description: 'Cập nhật tài khoản thành công' },
          400: { $ref: '#/components/responses/BadRequest' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
    },
    '/users/{id}/reset-password': {
      patch: {
        tags: ['Users'],
        summary: 'Admin đặt lại mật khẩu cho nhân viên (Chỉ ADMIN)',
        parameters: [{ $ref: '#/components/parameters/IdPath' }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['newPassword'],
                properties: { newPassword: { type: 'string', minLength: 6, example: 'newpass123' } },
              },
            },
          },
        },
        responses: {
          200: { description: 'Đặt lại mật khẩu thành công' },
          400: { $ref: '#/components/responses/BadRequest' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
    },
    '/users/{id}/status': {
      patch: {
        tags: ['Users'],
        summary: 'Vô hiệu hóa hoặc kích hoạt lại tài khoản (Chỉ ADMIN)',
        parameters: [{ $ref: '#/components/parameters/IdPath' }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['isActive'],
                properties: { isActive: { type: 'boolean', example: false } },
              },
            },
          },
        },
        responses: {
          200: { description: 'Cập nhật trạng thái tài khoản thành công' },
          400: { $ref: '#/components/responses/BadRequest' },
          403: { $ref: '#/components/responses/Forbidden' },
        },
      },
    },

    // ==================== CATEGORIES ====================
    '/categories': {
      get: {
        tags: ['Categories'],
        summary: 'Danh sách danh mục sản phẩm (ADMIN & STAFF)',
        parameters: [
          { $ref: '#/components/parameters/PageQuery' },
          { $ref: '#/components/parameters/LimitQuery' },
          { $ref: '#/components/parameters/SearchQuery' },
          { name: 'all', in: 'query', schema: { type: 'boolean' }, description: 'true để lấy toàn bộ cho dropdown' },
        ],
        responses: {
          200: { description: 'Danh sách danh mục' },
          401: { $ref: '#/components/responses/Unauthorized' },
        },
      },
      post: {
        tags: ['Categories'],
        summary: 'Thêm danh mục mới (Chỉ ADMIN)',
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/CategoryRequest' } } },
        },
        responses: {
          201: { description: 'Thêm danh mục thành công' },
          400: { $ref: '#/components/responses/BadRequest' },
          403: { $ref: '#/components/responses/Forbidden' },
          409: { $ref: '#/components/responses/Conflict' },
        },
      },
    },
    '/categories/{id}': {
      get: {
        tags: ['Categories'],
        summary: 'Chi tiết danh mục',
        parameters: [{ $ref: '#/components/parameters/IdPath' }],
        responses: {
          200: { description: 'Thông tin danh mục' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
      put: {
        tags: ['Categories'],
        summary: 'Cập nhật danh mục (Chỉ ADMIN)',
        parameters: [{ $ref: '#/components/parameters/IdPath' }],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/CategoryRequest' } } },
        },
        responses: {
          200: { description: 'Cập nhật danh mục thành công' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
          409: { $ref: '#/components/responses/Conflict' },
        },
      },
      delete: {
        tags: ['Categories'],
        summary: 'Xóa danh mục chưa có sản phẩm (Chỉ ADMIN)',
        parameters: [{ $ref: '#/components/parameters/IdPath' }],
        responses: {
          200: { description: 'Xóa danh mục thành công' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
          409: { $ref: '#/components/responses/Conflict' },
        },
      },
    },

    // ==================== PRODUCTS ====================
    '/products': {
      get: {
        tags: ['Products'],
        summary: 'Danh sách & tra cứu sản phẩm (ADMIN & STAFF)',
        parameters: [
          { $ref: '#/components/parameters/PageQuery' },
          { $ref: '#/components/parameters/LimitQuery' },
          { $ref: '#/components/parameters/SearchQuery' },
          { name: 'categoryId', in: 'query', schema: { type: 'integer' } },
          { name: 'status', in: 'query', schema: { type: 'string', enum: ['ACTIVE', 'INACTIVE'] } },
          { name: 'inStockOnly', in: 'query', schema: { type: 'boolean' } },
          { name: 'lowStock', in: 'query', schema: { type: 'boolean' } },
          { name: 'sortBy', in: 'query', schema: { type: 'string', enum: ['stockAsc', 'nameAsc'] } },
        ],
        responses: {
          200: { description: 'Danh sách sản phẩm kèm phân trang' },
          401: { $ref: '#/components/responses/Unauthorized' },
        },
      },
      post: {
        tags: ['Products'],
        summary: 'Thêm sản phẩm mới — tồn kho mặc định 0 (Chỉ ADMIN)',
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/ProductRequest' } } },
        },
        responses: {
          201: { description: 'Thêm sản phẩm thành công' },
          400: { $ref: '#/components/responses/BadRequest' },
          403: { $ref: '#/components/responses/Forbidden' },
          409: { $ref: '#/components/responses/Conflict' },
        },
      },
    },
    '/products/upload-image': {
      post: {
        tags: ['Products'],
        summary: 'Tải ảnh sản phẩm lên máy chủ (Chỉ ADMIN)',
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                required: ['image'],
                properties: {
                  image: { type: 'string', format: 'binary', description: 'Tệp ảnh JPG/PNG/WEBP/GIF tối đa 5MB' },
                },
              },
            },
          },
        },
        responses: {
          201: { description: 'Tải ảnh thành công, trả về imageUrl (/uploads/products/...)' },
          400: { $ref: '#/components/responses/BadRequest' },
          403: { $ref: '#/components/responses/Forbidden' },
        },
      },
    },
    '/products/{id}': {
      get: {
        tags: ['Products'],
        summary: 'Chi tiết sản phẩm',
        parameters: [{ $ref: '#/components/parameters/IdPath' }],
        responses: {
          200: { description: 'Thông tin sản phẩm' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
      put: {
        tags: ['Products'],
        summary: 'Cập nhật sản phẩm — CẤM sửa trực tiếp stockQuantity (Chỉ ADMIN)',
        parameters: [{ $ref: '#/components/parameters/IdPath' }],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/ProductRequest' } } },
        },
        responses: {
          200: { description: 'Cập nhật sản phẩm thành công' },
          400: { $ref: '#/components/responses/BadRequest' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
          409: { $ref: '#/components/responses/Conflict' },
        },
      },
      delete: {
        tags: ['Products'],
        summary: 'Xóa sản phẩm chưa phát sinh giao dịch (Chỉ ADMIN)',
        parameters: [{ $ref: '#/components/parameters/IdPath' }],
        responses: {
          200: { description: 'Xóa sản phẩm thành công' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
          409: { $ref: '#/components/responses/Conflict' },
        },
      },
    },
    '/products/{id}/status': {
      patch: {
        tags: ['Products'],
        summary: 'Chuyển trạng thái ACTIVE / INACTIVE (Chỉ ADMIN)',
        parameters: [{ $ref: '#/components/parameters/IdPath' }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['status'],
                properties: { status: { type: 'string', enum: ['ACTIVE', 'INACTIVE'], example: 'INACTIVE' } },
              },
            },
          },
        },
        responses: {
          200: { description: 'Đổi trạng thái kinh doanh thành công' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
    },

    // ==================== CUSTOMERS ====================
    '/customers': {
      get: {
        tags: ['Customers'],
        summary: 'Danh sách & tìm kiếm khách hàng (ADMIN & STAFF)',
        parameters: [
          { $ref: '#/components/parameters/PageQuery' },
          { $ref: '#/components/parameters/LimitQuery' },
          { $ref: '#/components/parameters/SearchQuery' },
          { name: 'all', in: 'query', schema: { type: 'boolean' } },
        ],
        responses: {
          200: { description: 'Danh sách khách hàng' },
        },
      },
      post: {
        tags: ['Customers'],
        summary: 'Thêm khách hàng mới (ADMIN & STAFF)',
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/CustomerRequest' } } },
        },
        responses: {
          201: { description: 'Thêm khách hàng thành công' },
          400: { $ref: '#/components/responses/BadRequest' },
          409: { $ref: '#/components/responses/Conflict' },
        },
      },
    },
    '/customers/{id}': {
      get: {
        tags: ['Customers'],
        summary: 'Chi tiết khách hàng',
        parameters: [{ $ref: '#/components/parameters/IdPath' }],
        responses: {
          200: { description: 'Thông tin khách hàng' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
      put: {
        tags: ['Customers'],
        summary: 'Cập nhật thông tin khách hàng (ADMIN & STAFF)',
        parameters: [{ $ref: '#/components/parameters/IdPath' }],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/CustomerRequest' } } },
        },
        responses: {
          200: { description: 'Cập nhật khách hàng thành công' },
          404: { $ref: '#/components/responses/NotFound' },
          409: { $ref: '#/components/responses/Conflict' },
        },
      },
      delete: {
        tags: ['Customers'],
        summary: 'Xóa khách hàng chưa có đơn hàng (Chỉ ADMIN)',
        parameters: [{ $ref: '#/components/parameters/IdPath' }],
        responses: {
          200: { description: 'Xóa khách hàng thành công' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
          409: { $ref: '#/components/responses/Conflict' },
        },
      },
    },
    '/customers/{id}/orders': {
      get: {
        tags: ['Customers'],
        summary: 'Lịch sử đơn hàng của khách (STAFF chỉ thấy đơn mình lập)',
        parameters: [
          { $ref: '#/components/parameters/IdPath' },
          { $ref: '#/components/parameters/PageQuery' },
          { $ref: '#/components/parameters/LimitQuery' },
        ],
        responses: {
          200: { description: 'Danh sách đơn hàng của khách hàng' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
    },

    // ==================== PROMOTIONS ====================
    '/promotions': {
      get: {
        tags: ['Promotions'],
        summary: 'Danh sách chương trình khuyến mại (ADMIN & STAFF)',
        parameters: [
          { $ref: '#/components/parameters/PageQuery' },
          { $ref: '#/components/parameters/LimitQuery' },
          { $ref: '#/components/parameters/SearchQuery' },
          { name: 'isActive', in: 'query', schema: { type: 'boolean' } },
          { name: 'activeOnly', in: 'query', schema: { type: 'boolean' }, description: 'Lấy các mã đang hiệu lực cho màn hình bán hàng' },
        ],
        responses: {
          200: { description: 'Danh sách mã khuyến mại' },
        },
      },
      post: {
        tags: ['Promotions'],
        summary: 'Tạo mã khuyến mại mới (Chỉ ADMIN)',
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/PromotionRequest' } } },
        },
        responses: {
          201: { description: 'Tạo mã khuyến mại thành công' },
          400: { $ref: '#/components/responses/BadRequest' },
          403: { $ref: '#/components/responses/Forbidden' },
          409: { $ref: '#/components/responses/Conflict' },
        },
      },
    },
    '/promotions/validate': {
      post: {
        tags: ['Promotions'],
        summary: 'Kiểm tra mã khuyến mại & tính trước số tiền giảm (ADMIN & STAFF)',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['code', 'subtotalAmount'],
                properties: {
                  code: { type: 'string', example: 'GIAM10' },
                  subtotalAmount: { type: 'number', example: 200000 },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Mã hợp lệ, trả về discountAmount và finalAmount' },
          400: { $ref: '#/components/responses/BadRequest' },
          404: { $ref: '#/components/responses/NotFound' },
          409: { $ref: '#/components/responses/Conflict' },
        },
      },
    },
    '/promotions/{id}': {
      put: {
        tags: ['Promotions'],
        summary: 'Cập nhật chương trình khuyến mại (Chỉ ADMIN)',
        parameters: [{ $ref: '#/components/parameters/IdPath' }],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/PromotionRequest' } } },
        },
        responses: {
          200: { description: 'Cập nhật thành công' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
          409: { $ref: '#/components/responses/Conflict' },
        },
      },
    },
    '/promotions/{id}/status': {
      patch: {
        tags: ['Promotions'],
        summary: 'Bật / tạm ngưng chương trình khuyến mại (Chỉ ADMIN)',
        parameters: [{ $ref: '#/components/parameters/IdPath' }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['isActive'],
                properties: { isActive: { type: 'boolean', example: false } },
              },
            },
          },
        },
        responses: {
          200: { description: 'Cập nhật trạng thái thành công' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
    },

    // ==================== ORDERS ====================
    '/orders': {
      get: {
        tags: ['Orders'],
        summary: 'Danh sách đơn hàng (STAFF chỉ thấy đơn do chính mình lập)',
        parameters: [
          { $ref: '#/components/parameters/PageQuery' },
          { $ref: '#/components/parameters/LimitQuery' },
          { $ref: '#/components/parameters/SearchQuery' },
          { name: 'status', in: 'query', schema: { type: 'string', enum: ['PENDING', 'CONFIRMED', 'CANCELLED'] } },
          { name: 'fromDate', in: 'query', schema: { type: 'string', example: '2026-12-01' } },
          { name: 'toDate', in: 'query', schema: { type: 'string', example: '2026-12-31' } },
        ],
        responses: {
          200: { description: 'Danh sách đơn hàng kèm phân trang' },
        },
      },
      post: {
        tags: ['Orders'],
        summary: 'Tạo đơn hàng mới trạng thái PENDING (chưa trừ tồn kho)',
        description:
          'Kiểm tra sản phẩm `ACTIVE` và đủ tồn kho; chốt giá bán & giá vốn hiện hành; áp dụng mã khuyến mại hoặc chiết khấu trực tiếp (STAFF tối đa 10%).',
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/OrderCreateRequest' } } },
        },
        responses: {
          201: { description: 'Tạo đơn hàng PENDING thành công' },
          400: { $ref: '#/components/responses/BadRequest' },
          403: { $ref: '#/components/responses/Forbidden' },
          409: { $ref: '#/components/responses/Conflict' },
        },
      },
    },
    '/orders/{id}': {
      get: {
        tags: ['Orders'],
        summary: 'Chi tiết đơn hàng (STAFF chỉ xem đơn của mình)',
        parameters: [{ $ref: '#/components/parameters/IdPath' }],
        responses: {
          200: { description: 'Chi tiết đơn hàng và các dòng sản phẩm' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
    },
    '/orders/{id}/confirm': {
      patch: {
        tags: ['Orders'],
        summary: 'Xác nhận đơn hàng PENDING → CONFIRMED & trừ tồn kho (Atomic Transaction)',
        description:
          'Chạy trong 1 Prisma `$transaction` với conditional update (`status = ACTIVE`, `stock_quantity >= quantity`) chống race condition & tồn âm, ghi `stock_transactions` loại `SALE`.',
        parameters: [{ $ref: '#/components/parameters/IdPath' }],
        responses: {
          200: { description: 'Xác nhận đơn và trừ tồn kho thành công' },
          400: { $ref: '#/components/responses/BadRequest' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
          409: { $ref: '#/components/responses/Conflict' },
        },
      },
    },
    '/orders/{id}/cancel': {
      patch: {
        tags: ['Orders'],
        summary: 'Hủy đơn hàng (hoàn kho + ghi CANCEL_RETURN nếu đang CONFIRMED; chặn hủy lần 2 → 409)',
        parameters: [{ $ref: '#/components/parameters/IdPath' }],
        responses: {
          200: { description: 'Hủy đơn thành công (kèm cờ restoredStock)' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
          409: { $ref: '#/components/responses/Conflict' },
        },
      },
    },

    // ==================== SUPPLIERS ====================
    '/suppliers': {
      get: {
        tags: ['Suppliers'],
        summary: 'Danh sách nhà cung cấp (ADMIN & STAFF)',
        parameters: [
          { $ref: '#/components/parameters/PageQuery' },
          { $ref: '#/components/parameters/LimitQuery' },
          { $ref: '#/components/parameters/SearchQuery' },
          { name: 'all', in: 'query', schema: { type: 'boolean' } },
        ],
        responses: {
          200: { description: 'Danh sách nhà cung cấp' },
        },
      },
      post: {
        tags: ['Suppliers'],
        summary: 'Thêm nhà cung cấp mới (Chỉ ADMIN)',
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/SupplierRequest' } } },
        },
        responses: {
          201: { description: 'Thêm nhà cung cấp thành công' },
          400: { $ref: '#/components/responses/BadRequest' },
          403: { $ref: '#/components/responses/Forbidden' },
        },
      },
    },
    '/suppliers/{id}': {
      get: {
        tags: ['Suppliers'],
        summary: 'Chi tiết nhà cung cấp',
        parameters: [{ $ref: '#/components/parameters/IdPath' }],
        responses: {
          200: { description: 'Thông tin nhà cung cấp' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
      put: {
        tags: ['Suppliers'],
        summary: 'Cập nhật nhà cung cấp (Chỉ ADMIN)',
        parameters: [{ $ref: '#/components/parameters/IdPath' }],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/SupplierRequest' } } },
        },
        responses: {
          200: { description: 'Cập nhật nhà cung cấp thành công' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
    },

    // ==================== PURCHASE RECEIPTS ====================
    '/purchase-receipts': {
      get: {
        tags: ['Purchase Receipts'],
        summary: 'Danh sách phiếu nhập kho (ADMIN & STAFF)',
        parameters: [
          { $ref: '#/components/parameters/PageQuery' },
          { $ref: '#/components/parameters/LimitQuery' },
          { $ref: '#/components/parameters/SearchQuery' },
          { name: 'supplierId', in: 'query', schema: { type: 'integer' } },
          { name: 'fromDate', in: 'query', schema: { type: 'string', example: '2026-12-01' } },
          { name: 'toDate', in: 'query', schema: { type: 'string', example: '2026-12-31' } },
        ],
        responses: {
          200: { description: 'Danh sách phiếu nhập kho' },
        },
      },
      post: {
        tags: ['Purchase Receipts'],
        summary: 'Lập phiếu nhập kho & cộng tồn kho (ADMIN & STAFF; bất biến sau khi lưu)',
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/PurchaseReceiptCreateRequest' } } },
        },
        responses: {
          201: { description: 'Lập phiếu nhập và cộng tồn kho thành công' },
          400: { $ref: '#/components/responses/BadRequest' },
        },
      },
    },
    '/purchase-receipts/{id}': {
      get: {
        tags: ['Purchase Receipts'],
        summary: 'Chi tiết phiếu nhập kho',
        parameters: [{ $ref: '#/components/parameters/IdPath' }],
        responses: {
          200: { description: 'Thông tin phiếu nhập và các dòng hàng nhập' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
    },

    // ==================== STOCK TRANSACTIONS ====================
    '/stock-transactions': {
      get: {
        tags: ['Stock Transactions'],
        summary: 'Tra cứu lịch sử biến động kho (ADMIN & STAFF)',
        parameters: [
          { $ref: '#/components/parameters/PageQuery' },
          { $ref: '#/components/parameters/LimitQuery' },
          { name: 'productId', in: 'query', schema: { type: 'integer' } },
          {
            name: 'transactionType',
            in: 'query',
            schema: { type: 'string', enum: ['IMPORT', 'SALE', 'CANCEL_RETURN', 'ADJUSTMENT'] },
          },
          { name: 'fromDate', in: 'query', schema: { type: 'string', example: '2026-12-01' } },
          { name: 'toDate', in: 'query', schema: { type: 'string', example: '2026-12-31' } },
        ],
        responses: {
          200: { description: 'Danh sách biến động kho kèm phân trang' },
        },
      },
    },
    '/stock-transactions/adjust': {
      post: {
        tags: ['Stock Transactions'],
        summary: 'Kiểm kê & điều chỉnh tồn kho thực tế — ghi ADJUSTMENT (Chỉ ADMIN)',
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/StockAdjustRequest' } } },
        },
        responses: {
          201: { description: 'Điều chỉnh tồn kho và ghi thẻ kho ADJUSTMENT thành công' },
          400: { $ref: '#/components/responses/BadRequest' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
          409: { $ref: '#/components/responses/Conflict' },
        },
      },
    },

    // ==================== REPORTS ====================
    '/reports/revenue': {
      get: {
        tags: ['Reports'],
        summary: 'Thống kê doanh thu, lợi nhuận gộp & năng suất KPI Sales (Chỉ ADMIN)',
        description:
          'Chỉ tính các đơn hàng ở trạng thái `CONFIRMED` lọc theo `confirmed_at`. Trả về tổng doanh thu, giảm giá, giá vốn, lợi nhuận gộp, doanh thu theo ngày, top sản phẩm bán chạy, cảnh báo sắp hết hàng và bảng hiệu suất KPI nhân viên.',
        parameters: [
          { name: 'fromDate', in: 'query', schema: { type: 'string', example: '2026-12-01' }, description: 'YYYY-MM-DD (mặc định 7 ngày gần nhất)' },
          { name: 'toDate', in: 'query', schema: { type: 'string', example: '2026-12-31' }, description: 'YYYY-MM-DD (>= fromDate)' },
        ],
        responses: {
          200: { description: 'Dữ liệu thống kê tổng hợp' },
          400: { $ref: '#/components/responses/BadRequest' },
          403: { $ref: '#/components/responses/Forbidden' },
        },
      },
    },

    // ==================== PUBLIC STOREFRONT ====================
    '/store/payment-config': {
      get: {
        tags: ['Storefront (Public)'],
        summary: 'Lấy thông tin tài khoản ngân hàng nhận chuyển khoản VietQR (Công khai)',
        security: [],
        responses: { 200: { description: 'Thông tin ngân hàng VietQR của cửa hàng' } },
      },
    },
    '/store/categories': {
      get: {
        tags: ['Storefront (Public)'],
        summary: 'Danh mục đang có sản phẩm mở bán (Công khai)',
        security: [],
        responses: { 200: { description: 'Danh sách danh mục' } },
      },
    },
    '/store/products': {
      get: {
        tags: ['Storefront (Public)'],
        summary: 'Danh sách sản phẩm ACTIVE cho trang khách mua hàng (không lộ giá vốn)',
        security: [],
        parameters: [
          { $ref: '#/components/parameters/SearchQuery' },
          { name: 'categoryId', in: 'query', schema: { type: 'integer' } },
          { name: 'sortBy', in: 'query', schema: { type: 'string', enum: ['priceAsc', 'priceDesc', 'newest'] } },
        ],
        responses: { 200: { description: 'Danh sách sản phẩm công khai' } },
      },
    },
    '/store/products/{id}': {
      get: {
        tags: ['Storefront (Public)'],
        summary: 'Chi tiết sản phẩm & gợi ý mua kèm (Công khai)',
        security: [],
        parameters: [{ $ref: '#/components/parameters/IdPath' }],
        responses: {
          200: { description: 'Thông tin sản phẩm và danh sách gợi ý' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
    },
    '/store/promotions': {
      get: {
        tags: ['Storefront (Public)'],
        summary: 'Danh sách mã khuyến mại đang có hiệu lực (Công khai)',
        security: [],
        responses: { 200: { description: 'Danh sách mã KM đang áp dụng' } },
      },
    },
    '/store/promotions/validate': {
      post: {
        tags: ['Storefront (Public)'],
        summary: 'Kiểm tra mã khuyến mại trên giỏ hàng khách online',
        security: [],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['code', 'subtotalAmount'],
                properties: {
                  code: { type: 'string', example: 'GIAM10' },
                  subtotalAmount: { type: 'number', example: 150000 },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Mã hợp lệ kèm số tiền giảm' },
          400: { $ref: '#/components/responses/BadRequest' },
        },
      },
    },
    '/store/orders': {
      get: {
        tags: ['Storefront (Public)'],
        summary: 'Khách tra cứu lịch sử đơn hàng bằng số điện thoại',
        security: [],
        parameters: [
          { name: 'phone', in: 'query', required: true, schema: { type: 'string', example: '0901234567' } },
          { name: 'status', in: 'query', schema: { type: 'string', enum: ['PENDING', 'CONFIRMED', 'CANCELLED'] } },
        ],
        responses: { 200: { description: 'Thông tin khách hàng và các đơn hàng đã đặt' } },
      },
      post: {
        tags: ['Storefront (Public)'],
        summary: 'Khách đặt đơn hàng Online (tạo đơn PENDING & lưu thông tin khách)',
        security: [],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['fullName', 'phone', 'address', 'items'],
                properties: {
                  fullName: { type: 'string', example: 'Nguyễn Minh Anh' },
                  phone: { type: 'string', example: '0909123456' },
                  address: { type: 'string', example: '25 Nguyễn Trãi, Quận 1, TP.HCM' },
                  note: { type: 'string', example: 'Gọi điện trước khi giao' },
                  paymentMethod: { type: 'string', enum: ['COD', 'VIETQR'], default: 'COD', example: 'VIETQR' },
                  promotionCode: { type: 'string', nullable: true, example: 'GIAM10' },
                  items: {
                    type: 'array',
                    items: {
                      type: 'object',
                      required: ['productId', 'quantity'],
                      properties: {
                        productId: { type: 'integer', example: 1 },
                        quantity: { type: 'integer', minimum: 1, example: 2 },
                      },
                    },
                  },
                },
              },
            },
          },
        },
        responses: {
          201: { description: 'Đặt hàng thành công, trả về mã đơn PENDING' },
          400: { $ref: '#/components/responses/BadRequest' },
        },
      },
    },
    '/store/orders/{id}/cancel': {
      patch: {
        tags: ['Storefront (Public)'],
        summary: 'Khách tự hủy đơn đang PENDING theo SĐT đặt hàng',
        security: [],
        parameters: [{ $ref: '#/components/parameters/IdPath' }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['phone'],
                properties: { phone: { type: 'string', example: '0909123456' } },
              },
            },
          },
        },
        responses: {
          200: { description: 'Hủy đơn thành công' },
          404: { $ref: '#/components/responses/NotFound' },
          409: { $ref: '#/components/responses/Conflict' },
        },
      },
    },

    // ==================== CHAT (SOCKET.IO & REST) ====================
    '/chat/conversations': {
      get: {
        tags: ['Chat (Socket.IO & REST)'],
        summary: 'Danh sách cuộc trò chuyện với khách hàng (ADMIN & STAFF)',
        parameters: [
          {
            name: 'status',
            in: 'query',
            schema: { type: 'string', enum: ['OPEN', 'CLOSED'] },
          },
          { $ref: '#/components/parameters/SearchQuery' },
        ],
        responses: {
          200: { description: 'Danh sách hội thoại & tổng số tin chưa đọc' },
          401: { $ref: '#/components/responses/Unauthorized' },
        },
      },
    },
    '/chat/conversations/{id}/messages': {
      get: {
        tags: ['Chat (Socket.IO & REST)'],
        summary: 'Lấy lịch sử tin nhắn của một hội thoại và đánh dấu đã đọc (ADMIN & STAFF)',
        parameters: [{ $ref: '#/components/parameters/IdPath' }],
        responses: {
          200: { description: 'Thông tin hội thoại & danh sách tin nhắn' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
    },
    '/chat/conversations/{id}/status': {
      patch: {
        tags: ['Chat (Socket.IO & REST)'],
        summary: 'Đóng hoặc mở lại cuộc trò chuyện (ADMIN & STAFF)',
        parameters: [{ $ref: '#/components/parameters/IdPath' }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['status'],
                properties: {
                  status: { type: 'string', enum: ['OPEN', 'CLOSED'], example: 'CLOSED' },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Cập nhật trạng thái thành công' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
    },
    '/store/chat/session': {
      post: {
        tags: ['Chat (Socket.IO & REST)'],
        summary: 'Khách hàng tạo mới hoặc tiếp tục phiên chat hỗ trợ (Public)',
        security: [],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  sessionKey: { type: 'string', nullable: true },
                  customerName: { type: 'string', example: 'Nguyễn Minh Anh' },
                  customerPhone: { type: 'string', nullable: true, example: '0909123456' },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Trả về phiên chat đang có & tin nhắn' },
          201: { description: 'Tạo phiên chat mới kèm lời chào hệ thống' },
        },
      },
    },
    '/store/chat/session/{sessionKey}': {
      get: {
        tags: ['Chat (Socket.IO & REST)'],
        summary: 'Lấy lịch sử phiên chat của khách hàng theo sessionKey (Public)',
        security: [],
        parameters: [
          {
            name: 'sessionKey',
            in: 'path',
            required: true,
            schema: { type: 'string' },
          },
        ],
        responses: {
          200: { description: 'Thông tin hội thoại & lịch sử tin nhắn' },
        },
      },
    },
  },
};

module.exports = swaggerSpec;
