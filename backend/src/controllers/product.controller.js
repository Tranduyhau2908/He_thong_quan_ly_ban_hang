const productService = require('../services/product.service');

async function listProducts(req, res, next) {
  try {
    const result = await productService.listProducts(req.query);
    res.json({
      success: true,
      data: result.items,
      pagination: result.pagination,
    });
  } catch (error) {
    next(error);
  }
}

async function getProductById(req, res, next) {
  try {
    const product = await productService.getProductById(req.params.id);
    res.json({ success: true, data: product });
  } catch (error) {
    next(error);
  }
}

async function createProduct(req, res, next) {
  try {
    const product = await productService.createProduct(req.body);
    res.status(201).json({
      success: true,
      message: 'Thêm sản phẩm thành công',
      data: product,
    });
  } catch (error) {
    next(error);
  }
}

async function updateProduct(req, res, next) {
  try {
    const product = await productService.updateProduct(req.params.id, req.body);
    res.json({
      success: true,
      message: 'Cập nhật sản phẩm thành công',
      data: product,
    });
  } catch (error) {
    next(error);
  }
}

async function updateProductStatus(req, res, next) {
  try {
    const product = await productService.updateProductStatus(req.params.id, req.body.status);
    res.json({
      success: true,
      message:
        product.status === 'ACTIVE'
          ? 'Đã mở lại kinh doanh sản phẩm'
          : 'Đã chuyển sản phẩm sang trạng thái ngừng kinh doanh',
      data: product,
    });
  } catch (error) {
    next(error);
  }
}

async function deleteProduct(req, res, next) {
  try {
    const result = await productService.deleteProduct(req.params.id);
    res.json({
      success: true,
      message: 'Xóa sản phẩm thành công',
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

async function uploadProductImage(req, res, next) {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'Vui lòng chọn tệp hình ảnh để tải lên',
      });
    }
    const imageUrl = `/uploads/products/${req.file.filename}`;
    return res.status(201).json({
      success: true,
      message: 'Tải ảnh sản phẩm thành công',
      data: { imageUrl },
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  listProducts,
  getProductById,
  createProduct,
  updateProduct,
  updateProductStatus,
  deleteProduct,
  uploadProductImage,
};
