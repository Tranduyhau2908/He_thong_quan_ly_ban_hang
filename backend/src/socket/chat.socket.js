const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const prisma = require('../config/prisma');
const chatService = require('../services/chat.service');

const STAFF_ROOM = 'staff_room';
const convRoom = (id) => `conv:${id}`;

let ioInstance = null;
const onlineStaffSockets = new Map(); // socket.id -> { userId, fullName, role }

function getOnlineStaffSummary() {
  const uniqueUsers = new Set();
  for (const info of onlineStaffSockets.values()) {
    uniqueUsers.add(info.userId);
  }
  return {
    count: uniqueUsers.size,
    online: uniqueUsers.size > 0,
  };
}

function broadcastStaffOnline() {
  if (!ioInstance) return;
  ioInstance.emit('chat:staff_online', getOnlineStaffSummary());
}

function initChatSocket(httpServer) {
  const allowedOrigins = env.corsOrigin
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  const io = new Server(httpServer, {
    cors: {
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        if (
          allowedOrigins.includes(origin) ||
          /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)
        ) {
          return callback(null, true);
        }
        return callback(new Error('Origin không được phép kết nối Socket'));
      },
      credentials: true,
    },
    pingTimeout: 25000,
    pingInterval: 10000,
  });

  ioInstance = io;

  // Authenticate Staff/Admin via JWT if provided; otherwise treat as Customer guest socket
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      const sessionKey = socket.handshake.auth?.sessionKey;

      if (token) {
        const decoded = jwt.verify(token, env.jwtSecret);
        const user = await prisma.user.findUnique({
          where: { id: decoded.userId },
          select: { id: true, username: true, fullName: true, role: true, isActive: true },
        });
        if (!user || !user.isActive) {
          return next(new Error('Phiên đăng nhập nhân viên không hợp lệ'));
        }
        socket.data.actorType = 'STAFF';
        socket.data.user = user;
        return next();
      }

      socket.data.actorType = 'CUSTOMER';
      socket.data.sessionKey = sessionKey ? String(sessionKey).trim().slice(0, 64) : null;
      return next();
    } catch (err) {
      return next(new Error('Xác thực kết nối Socket thất bại'));
    }
  });

  io.on('connection', (socket) => {
    const isStaff = socket.data.actorType === 'STAFF';

    if (isStaff) {
      socket.join(STAFF_ROOM);
      onlineStaffSockets.set(socket.id, {
        userId: socket.data.user.id,
        fullName: socket.data.user.fullName,
        role: socket.data.user.role,
      });
      broadcastStaffOnline();
    } else {
      socket.emit('chat:staff_online', getOnlineStaffSummary());
    }

    // Customer initializes or resumes a chat session
    socket.on('chat:customer_init', async (payload = {}, ack) => {
      try {
        if (isStaff) {
          if (typeof ack === 'function') ack({ ok: false, error: 'Tài khoản nhân viên không dùng sự kiện này' });
          return;
        }

        const key = payload.sessionKey || socket.data.sessionKey;
        const result = await chatService.getOrCreateCustomerConversation({
          sessionKey: key,
          customerName: payload.customerName,
          customerPhone: payload.customerPhone,
        });

        socket.data.sessionKey = result.conversation.sessionKey;
        socket.data.conversationId = result.conversation.id;
        socket.join(convRoom(result.conversation.id));

        if (result.isNew) {
          io.to(STAFF_ROOM).emit('chat:conversation_updated', result.conversation);
        }

        if (typeof ack === 'function') {
          ack({
            ok: true,
            conversation: result.conversation,
            messages: result.messages,
            staffOnline: getOnlineStaffSummary(),
          });
        }
      } catch (err) {
        if (typeof ack === 'function') {
          ack({ ok: false, error: err.message || 'Không thể khởi tạo phiên chat' });
        }
      }
    });

    // Staff/Admin opens & joins a specific customer conversation
    socket.on('chat:join_conversation', async ({ conversationId } = {}, ack) => {
      try {
        if (!isStaff) {
          if (typeof ack === 'function') ack({ ok: false, error: 'Không có quyền truy cập' });
          return;
        }
        const id = Number(conversationId);
        if (!Number.isInteger(id) || id <= 0) {
          if (typeof ack === 'function') ack({ ok: false, error: 'ID cuộc trò chuyện không hợp lệ' });
          return;
        }

        const result = await chatService.getConversationWithMessages(id, { markStaffRead: true });
        socket.join(convRoom(id));
        io.to(STAFF_ROOM).emit('chat:conversation_updated', result.conversation);

        if (typeof ack === 'function') {
          ack({ ok: true, conversation: result.conversation, messages: result.messages });
        }
      } catch (err) {
        if (typeof ack === 'function') {
          ack({ ok: false, error: err.message || 'Không thể mở cuộc trò chuyện' });
        }
      }
    });

    socket.on('chat:leave_conversation', ({ conversationId } = {}) => {
      const id = Number(conversationId);
      if (Number.isInteger(id) && id > 0) {
        socket.leave(convRoom(id));
      }
    });

    // Customer marks messages from staff as read
    socket.on('chat:customer_read', async ({ conversationId } = {}) => {
      try {
        if (isStaff) return;
        const id = Number(conversationId || socket.data.conversationId);
        if (!id || id !== socket.data.conversationId) return;
        await chatService.markConversationRead(id, 'CUSTOMER');
      } catch (_) {
        // ignore non-critical read-receipt error
      }
    });

    // Send a real-time chat message (Customer OR Staff/Admin)
    socket.on('chat:send_message', async (payload = {}, ack) => {
      try {
        const id = Number(payload.conversationId || socket.data.conversationId);
        if (!Number.isInteger(id) || id <= 0) {
          if (typeof ack === 'function') ack({ ok: false, error: 'Thiếu thông tin cuộc trò chuyện' });
          return;
        }

        let senderType = 'CUSTOMER';
        let senderUserId = null;
        let senderName = 'Khách hàng';

        if (isStaff) {
          senderType = 'STAFF';
          senderUserId = socket.data.user.id;
          senderName = socket.data.user.fullName;
        } else {
          const conv = await prisma.chatConversation.findUnique({ where: { id } });
          if (!conv || conv.sessionKey !== socket.data.sessionKey) {
            if (typeof ack === 'function') ack({ ok: false, error: 'Bạn không có quyền gửi vào hội thoại này' });
            return;
          }
          senderName = conv.customerName;
          socket.join(convRoom(id));
        }

        const { conversation, message } = await chatService.createMessage({
          conversationId: id,
          senderType,
          senderUserId,
          senderName,
          content: payload.content,
        });

        // Deliver message to both parties in the conversation room
        io.to(convRoom(id)).emit('chat:new_message', { conversation, message });

        // Notify all connected Staff/Admin so sidebar inbox & unread badge update live
        io.to(STAFF_ROOM).emit('chat:conversation_updated', conversation);
        if (senderType === 'CUSTOMER') {
          io.to(STAFF_ROOM).emit('chat:customer_message_alert', {
            conversation,
            message,
          });
        }

        if (typeof ack === 'function') {
          ack({ ok: true, conversation, message });
        }
      } catch (err) {
        if (typeof ack === 'function') {
          ack({ ok: false, error: err.message || 'Không thể gửi tin nhắn' });
        }
      }
    });

    // Real-time typing indicator
    socket.on('chat:typing', ({ conversationId, isTyping } = {}) => {
      const id = Number(conversationId || socket.data.conversationId);
      if (!Number.isInteger(id) || id <= 0) return;

      if (!isStaff && id !== socket.data.conversationId) return;

      socket.to(convRoom(id)).emit('chat:typing', {
        conversationId: id,
        senderType: isStaff ? 'STAFF' : 'CUSTOMER',
        senderName: isStaff ? socket.data.user.fullName : 'Khách hàng',
        isTyping: Boolean(isTyping),
      });
    });

    // Staff/Admin closes or reopens a conversation
    socket.on('chat:update_status', async ({ conversationId, status } = {}, ack) => {
      try {
        if (!isStaff) {
          if (typeof ack === 'function') ack({ ok: false, error: 'Không có quyền thao tác' });
          return;
        }
        const id = Number(conversationId);
        const result = await chatService.updateConversationStatus(id, status, socket.data.user);

        io.to(convRoom(id)).emit('chat:new_message', result);
        io.to(STAFF_ROOM).emit('chat:conversation_updated', result.conversation);

        if (typeof ack === 'function') {
          ack({ ok: true, ...result });
        }
      } catch (err) {
        if (typeof ack === 'function') {
          ack({ ok: false, error: err.message || 'Không thể cập nhật trạng thái hội thoại' });
        }
      }
    });

    socket.on('disconnect', () => {
      if (isStaff) {
        onlineStaffSockets.delete(socket.id);
        broadcastStaffOnline();
      }
    });
  });

  return io;
}

function getIo() {
  return ioInstance;
}

module.exports = {
  initChatSocket,
  getIo,
  getOnlineStaffSummary,
  STAFF_ROOM,
  convRoom,
};
