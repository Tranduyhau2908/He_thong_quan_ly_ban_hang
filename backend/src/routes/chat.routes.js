const express = require('express');
const chatController = require('../controllers/chat.controller');
const authenticate = require('../middlewares/auth.middleware');
const authorize = require('../middlewares/rbac.middleware');
const { validateIdParam, validateBody } = require('../middlewares/validate.middleware');

const router = express.Router();

router.use(authenticate, authorize('ADMIN', 'STAFF'));

router.get('/conversations', chatController.listConversations);
router.get('/conversations/:id/messages', validateIdParam(), chatController.getConversationMessages);
router.patch(
  '/conversations/:id/status',
  validateIdParam(),
  validateBody((body) => {
    const errors = [];
    if (!['OPEN', 'CLOSED'].includes(body.status)) {
      errors.push('Trạng thái phải là OPEN hoặc CLOSED');
    }
    return errors;
  }),
  chatController.updateConversationStatus
);

module.exports = router;
