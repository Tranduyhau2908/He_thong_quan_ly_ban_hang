const crypto = require('crypto');
const prisma = require('../config/prisma');
const AppError = require('../utils/appError');

const CONVERSATION_INCLUDE = {
  assignedUser: {
    select: { id: true, fullName: true, role: true },
  },
};

function sanitizePreview(text) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  return clean.length > 200 ? `${clean.slice(0, 197)}...` : clean;
}

function generateSessionKey() {
  return `chat_${crypto.randomBytes(16).toString('hex')}`;
}

async function getOrCreateCustomerConversation({ sessionKey, customerName, customerPhone }) {
  const cleanKey = String(sessionKey || '').trim().slice(0, 64) || generateSessionKey();
  const cleanName = String(customerName || '').trim().slice(0, 100);
  const cleanPhone = customerPhone ? String(customerPhone).trim().slice(0, 20) : null;

  const existing = await prisma.chatConversation.findUnique({
    where: { sessionKey: cleanKey },
    include: CONVERSATION_INCLUDE,
  });

  if (existing) {
    let conversation = existing;
    const updates = {};
    if (cleanName && cleanName !== existing.customerName) {
      updates.customerName = cleanName;
    }
    if (cleanPhone && cleanPhone !== existing.customerPhone) {
      updates.customerPhone = cleanPhone;
    }

    if (Object.keys(updates).length > 0) {
      conversation = await prisma.chatConversation.update({
        where: { id: existing.id },
        data: updates,
        include: CONVERSATION_INCLUDE,
      });
    }

    const messages = await prisma.chatMessage.findMany({
      where: { conversationId: conversation.id },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });

    return { conversation, messages, isNew: false };
  }

  const finalName = cleanName || 'Khách ghé thăm';
  const welcomeText = `Xin chào ${finalName}! Chào mừng bạn đến với TIỆM NHỎ. Nhân viên bán hàng sẽ phản hồi bạn ngay trong giây lát.`;

  const created = await prisma.$transaction(async (tx) => {
    const conv = await tx.chatConversation.create({
      data: {
        sessionKey: cleanKey,
        customerName: finalName,
        customerPhone: cleanPhone,
        status: 'OPEN',
        unreadStaffCount: 0,
        unreadCustomerCount: 0,
        lastMessagePreview: sanitizePreview(welcomeText),
        lastMessageAt: new Date(),
      },
      include: CONVERSATION_INCLUDE,
    });

    const welcomeMsg = await tx.chatMessage.create({
      data: {
        conversationId: conv.id,
        senderType: 'SYSTEM',
        senderName: 'TIỆM NHỎ',
        content: welcomeText,
      },
    });

    return { conversation: conv, messages: [welcomeMsg], isNew: true };
  });

  return created;
}

async function getCustomerConversationBySession(sessionKey) {
  const cleanKey = String(sessionKey || '').trim();
  if (!cleanKey) return null;

  const conversation = await prisma.chatConversation.findUnique({
    where: { sessionKey: cleanKey },
    include: CONVERSATION_INCLUDE,
  });
  if (!conversation) return null;

  const messages = await prisma.chatMessage.findMany({
    where: { conversationId: conversation.id },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
  });

  return { conversation, messages };
}

async function listConversations(query = {}) {
  const where = {};

  if (query.status && ['OPEN', 'CLOSED'].includes(String(query.status).toUpperCase())) {
    where.status = String(query.status).toUpperCase();
  }

  if (query.search && String(query.search).trim()) {
    const keyword = String(query.search).trim();
    where.OR = [
      { customerName: { contains: keyword } },
      { customerPhone: { contains: keyword } },
      { lastMessagePreview: { contains: keyword } },
    ];
  }

  const [items, agg] = await Promise.all([
    prisma.chatConversation.findMany({
      where,
      include: CONVERSATION_INCLUDE,
      orderBy: [{ lastMessageAt: 'desc' }, { id: 'desc' }],
      take: 100,
    }),
    prisma.chatConversation.aggregate({
      _sum: { unreadStaffCount: true },
    }),
  ]);

  return {
    items,
    totalUnread: agg._sum.unreadStaffCount || 0,
  };
}

async function getConversationWithMessages(conversationId, { markStaffRead = false } = {}) {
  const id = Number(conversationId);
  const conversation = await prisma.chatConversation.findUnique({
    where: { id },
    include: CONVERSATION_INCLUDE,
  });

  if (!conversation) {
    throw new AppError(404, 'Không tìm thấy cuộc trò chuyện');
  }

  let currentConv = conversation;
  if (markStaffRead && conversation.unreadStaffCount > 0) {
    currentConv = await prisma.chatConversation.update({
      where: { id },
      data: { unreadStaffCount: 0 },
      include: CONVERSATION_INCLUDE,
    });
  }

  const messages = await prisma.chatMessage.findMany({
    where: { conversationId: id },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
  });

  return { conversation: currentConv, messages };
}

async function markConversationRead(conversationId, side) {
  const id = Number(conversationId);
  const data =
    side === 'STAFF'
      ? { unreadStaffCount: 0 }
      : { unreadCustomerCount: 0 };

  const updated = await prisma.chatConversation.update({
    where: { id },
    data,
    include: CONVERSATION_INCLUDE,
  });

  return updated;
}

async function createMessage({ conversationId, senderType, senderUserId = null, senderName, content }) {
  const id = Number(conversationId);
  const trimmed = String(content || '').trim();
  if (!trimmed) {
    throw new AppError(400, 'Nội dung tin nhắn không được để trống');
  }
  if (trimmed.length > 1000) {
    throw new AppError(400, 'Tin nhắn không được vượt quá 1.000 ký tự');
  }

  return prisma.$transaction(async (tx) => {
    const existing = await tx.chatConversation.findUnique({ where: { id } });
    if (!existing) {
      throw new AppError(404, 'Cuộc trò chuyện không tồn tại');
    }

    const message = await tx.chatMessage.create({
      data: {
        conversationId: id,
        senderType,
        senderUserId,
        senderName: String(senderName || '').trim().slice(0, 100) || 'Người dùng',
        content: trimmed,
      },
    });

    const convUpdate = {
      lastMessagePreview: sanitizePreview(trimmed),
      lastMessageAt: message.createdAt,
    };

    if (senderType === 'CUSTOMER') {
      convUpdate.unreadStaffCount = { increment: 1 };
      convUpdate.unreadCustomerCount = 0;
      if (existing.status === 'CLOSED') {
        convUpdate.status = 'OPEN';
      }
    } else if (senderType === 'STAFF') {
      convUpdate.unreadCustomerCount = { increment: 1 };
      convUpdate.unreadStaffCount = 0;
      if (senderUserId) {
        convUpdate.assignedUserId = senderUserId;
      }
      if (existing.status === 'CLOSED') {
        convUpdate.status = 'OPEN';
      }
    }

    const conversation = await tx.chatConversation.update({
      where: { id },
      data: convUpdate,
      include: CONVERSATION_INCLUDE,
    });

    return { conversation, message };
  });
}

async function updateConversationStatus(conversationId, status, actorUser) {
  const id = Number(conversationId);
  if (!['OPEN', 'CLOSED'].includes(status)) {
    throw new AppError(400, 'Trạng thái cuộc trò chuyện phải là OPEN hoặc CLOSED');
  }

  return prisma.$transaction(async (tx) => {
    const existing = await tx.chatConversation.findUnique({ where: { id } });
    if (!existing) {
      throw new AppError(404, 'Không tìm thấy cuộc trò chuyện');
    }

    const actorName = actorUser?.fullName || 'Nhân viên';
    const noteText =
      status === 'CLOSED'
        ? `${actorName} đã đánh dấu hoàn tất cuộc trò chuyện. Bạn vẫn có thể nhắn tin lại bất cứ lúc nào.`
        : `${actorName} đã mở lại cuộc trò chuyện.`;

    const systemMessage = await tx.chatMessage.create({
      data: {
        conversationId: id,
        senderType: 'SYSTEM',
        senderUserId: actorUser?.id || null,
        senderName: 'Hệ thống',
        content: noteText,
      },
    });

    const conversation = await tx.chatConversation.update({
      where: { id },
      data: {
        status,
        unreadStaffCount: 0,
        lastMessagePreview: sanitizePreview(noteText),
        lastMessageAt: systemMessage.createdAt,
      },
      include: CONVERSATION_INCLUDE,
    });

    return { conversation, message: systemMessage };
  });
}

module.exports = {
  getOrCreateCustomerConversation,
  getCustomerConversationBySession,
  listConversations,
  getConversationWithMessages,
  markConversationRead,
  createMessage,
  updateConversationStatus,
};
