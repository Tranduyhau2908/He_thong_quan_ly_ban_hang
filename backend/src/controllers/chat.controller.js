const chatService = require('../services/chat.service');
const { getIo, getOnlineStaffSummary, STAFF_ROOM, convRoom } = require('../socket/chat.socket');

// Staff / Admin endpoints
async function listConversations(req, res, next) {
  try {
    const result = await chatService.listConversations(req.query);
    res.json({
      success: true,
      data: result.items,
      meta: {
        totalUnread: result.totalUnread,
        staffOnline: getOnlineStaffSummary(),
      },
    });
  } catch (error) {
    next(error);
  }
}

async function getConversationMessages(req, res, next) {
  try {
    const result = await chatService.getConversationWithMessages(req.params.id, {
      markStaffRead: true,
    });
    const io = getIo();
    if (io) {
      io.to(STAFF_ROOM).emit('chat:conversation_updated', result.conversation);
    }
    res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

async function updateConversationStatus(req, res, next) {
  try {
    const result = await chatService.updateConversationStatus(
      req.params.id,
      req.body.status,
      req.user
    );
    const io = getIo();
    if (io) {
      io.to(convRoom(result.conversation.id)).emit('chat:new_message', result);
      io.to(STAFF_ROOM).emit('chat:conversation_updated', result.conversation);
    }
    res.json({
      success: true,
      message:
        req.body.status === 'CLOSED'
          ? 'Đã đánh dấu hoàn tất cuộc trò chuyện'
          : 'Đã mở lại cuộc trò chuyện',
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

// Public Customer storefront endpoints
async function initCustomerSession(req, res, next) {
  try {
    const result = await chatService.getOrCreateCustomerConversation(req.body);
    const io = getIo();
    if (io && result.isNew) {
      io.to(STAFF_ROOM).emit('chat:conversation_updated', result.conversation);
    }
    res.status(result.isNew ? 201 : 200).json({
      success: true,
      data: {
        ...result,
        staffOnline: getOnlineStaffSummary(),
      },
    });
  } catch (error) {
    next(error);
  }
}

async function getCustomerSession(req, res, next) {
  try {
    const result = await chatService.getCustomerConversationBySession(req.params.sessionKey);
    res.json({
      success: true,
      data: result
        ? { ...result, staffOnline: getOnlineStaffSummary() }
        : { conversation: null, messages: [], staffOnline: getOnlineStaffSummary() },
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  listConversations,
  getConversationMessages,
  updateConversationStatus,
  initCustomerSession,
  getCustomerSession,
};
