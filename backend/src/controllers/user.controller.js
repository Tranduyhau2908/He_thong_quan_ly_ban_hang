const userService = require('../services/user.service');

async function listUsers(req, res, next) {
  try {
    const result = await userService.listUsers(req.query);
    res.json({
      success: true,
      data: result.items,
      pagination: result.pagination,
    });
  } catch (error) {
    next(error);
  }
}

async function getUserById(req, res, next) {
  try {
    const user = await userService.getUserById(req.params.id);
    res.json({ success: true, data: user });
  } catch (error) {
    next(error);
  }
}

async function createUser(req, res, next) {
  try {
    const user = await userService.createUser(req.body);
    res.status(201).json({
      success: true,
      message: 'Tạo tài khoản thành công',
      data: user,
    });
  } catch (error) {
    next(error);
  }
}

async function updateUser(req, res, next) {
  try {
    const user = await userService.updateUser(req.params.id, req.body, req.user);
    res.json({
      success: true,
      message: 'Cập nhật tài khoản thành công',
      data: user,
    });
  } catch (error) {
    next(error);
  }
}

async function resetPassword(req, res, next) {
  try {
    const user = await userService.resetPassword(req.params.id, req.body.newPassword);
    res.json({
      success: true,
      message: 'Đặt lại mật khẩu thành công',
      data: user,
    });
  } catch (error) {
    next(error);
  }
}

async function updateUserStatus(req, res, next) {
  try {
    const user = await userService.updateUserStatus(
      req.params.id,
      req.body.isActive,
      req.user
    );
    res.json({
      success: true,
      message: user.isActive
        ? 'Đã kích hoạt lại tài khoản'
        : 'Đã vô hiệu hóa tài khoản',
      data: user,
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  listUsers,
  getUserById,
  createUser,
  updateUser,
  resetPassword,
  updateUserStatus,
};
