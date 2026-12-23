import { useState, useEffect, useRef, useMemo } from 'react';
import {
  MessageSquare,
  Search,
  Send,
  Phone,
  CheckCircle2,
  RotateCcw,
  Wifi,
  WifiOff,
  UserCheck,
  Sparkles,
} from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useStaffChat } from '../context/StaffChatContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const QUICK_REPLIES = [
  'Xin chào! TIỆM NHỎ có thể hỗ trợ bạn món nào ạ?',
  'Sản phẩm này hiện vẫn còn hàng sẵn tại cửa hàng ạ!',
  'Bạn có thể nhập mã GIAM10 để giảm 10% cho đơn từ 50.000₫ nhé!',
  'Bạn quét mã VietQR xong nhắn mình xác nhận đơn ngay nhé!',
];

function formatTimeShort(iso) {
  if (!iso) return '';
  try {
    const d = new Date(iso);
    const now = new Date();
    const sameDay =
      d.getDate() === now.getDate() &&
      d.getMonth() === now.getMonth() &&
      d.getFullYear() === now.getFullYear();
    if (sameDay) {
      return d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
    }
    return d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' });
  } catch {
    return '';
  }
}

function formatMessageTime(iso) {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleTimeString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export default function ChatSupportPage() {
  const { user } = useAuth();
  const toast = useToast();
  const {
    socket,
    connected,
    conversations,
    loadingConversations,
    totalUnread,
    refreshConversations,
    activeConversationId,
    setActiveConversationId,
  } = useStaffChat();

  const [statusTab, setStatusTab] = useState('ALL');
  const [search, setSearch] = useState('');
  const [messages, setMessages] = useState([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [customerTyping, setCustomerTyping] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const messagesEndRef = useRef(null);
  const typingTimerRef = useRef(null);
  const customerTypingTimerRef = useRef(null);

  const filteredConversations = useMemo(() => {
    const q = search.trim().toLowerCase();
    return conversations.filter((c) => {
      if (statusTab !== 'ALL' && c.status !== statusTab) return false;
      if (!q) return true;
      return (
        String(c.customerName || '').toLowerCase().includes(q) ||
        String(c.customerPhone || '').toLowerCase().includes(q) ||
        String(c.lastMessagePreview || '').toLowerCase().includes(q)
      );
    });
  }, [conversations, statusTab, search]);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeConversationId) || null,
    [conversations, activeConversationId]
  );

  // Clear activeConversationId on unmount so background alerts resume
  useEffect(() => {
    return () => {
      setActiveConversationId(null);
    };
  }, [setActiveConversationId]);

  // Auto-select first conversation on initial load if none selected
  useEffect(() => {
    if (!activeConversationId && filteredConversations.length > 0) {
      setActiveConversationId(filteredConversations[0].id);
    }
  }, [activeConversationId, filteredConversations, setActiveConversationId]);

  // Join room & load messages whenever activeConversationId changes
  useEffect(() => {
    if (!activeConversationId) {
      setMessages([]);
      return undefined;
    }

    let cancelled = false;
    setLoadingMessages(true);
    setCustomerTyping(false);

    const loadViaSocketOrApi = async () => {
      if (socket && socket.connected) {
        socket.emit('chat:join_conversation', { conversationId: activeConversationId }, (res) => {
          if (cancelled) return;
          setLoadingMessages(false);
          if (res?.ok) {
            setMessages(res.messages || []);
          } else {
            toast.error(res?.error || 'Không thể tải lịch sử chat');
          }
        });
      } else {
        try {
          const res = await api.get(`/chat/conversations/${activeConversationId}/messages`);
          if (!cancelled) {
            setMessages(res.data?.data?.messages || []);
            refreshConversations();
          }
        } catch (err) {
          if (!cancelled) toast.error(getErrorMessage(err, 'Không thể tải lịch sử chat'));
        } finally {
          if (!cancelled) setLoadingMessages(false);
        }
      }
    };

    loadViaSocketOrApi();

    return () => {
      cancelled = true;
      if (socket && activeConversationId) {
        socket.emit('chat:leave_conversation', { conversationId: activeConversationId });
      }
    };
  }, [activeConversationId, socket, connected, refreshConversations, toast]);

  // Listen to live messages & typing for the currently open conversation
  useEffect(() => {
    if (!socket) return undefined;

    const handleNewMessage = ({ conversation, message }) => {
      if (!message || message.conversationId !== activeConversationId) return;

      setMessages((prev) => {
        if (prev.some((m) => m.id === message.id)) return prev;
        return [...prev, message];
      });

      if (message.senderType === 'CUSTOMER') {
        setCustomerTyping(false);
        // Mark read immediately since staff is viewing this conversation
        socket.emit('chat:join_conversation', { conversationId: conversation.id });
      }
    };

    const handleTyping = ({ conversationId, senderType, isTyping }) => {
      if (conversationId !== activeConversationId || senderType !== 'CUSTOMER') return;
      setCustomerTyping(Boolean(isTyping));
      clearTimeout(customerTypingTimerRef.current);
      if (isTyping) {
        customerTypingTimerRef.current = setTimeout(() => setCustomerTyping(false), 3500);
      }
    };

    socket.on('chat:new_message', handleNewMessage);
    socket.on('chat:typing', handleTyping);

    return () => {
      clearTimeout(customerTypingTimerRef.current);
      socket.off('chat:new_message', handleNewMessage);
      socket.off('chat:typing', handleTyping);
    };
  }, [socket, activeConversationId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, customerTyping]);

  const sendMessage = (text) => {
    const trimmed = String(text || '').trim();
    if (!trimmed || !activeConversationId || !socket || sending) return;

    setSending(true);
    socket.emit('chat:typing', {
      conversationId: activeConversationId,
      isTyping: false,
    });

    socket.emit(
      'chat:send_message',
      { conversationId: activeConversationId, content: trimmed },
      (res) => {
        setSending(false);
        if (!res?.ok) {
          toast.error(res?.error || 'Không thể gửi tin nhắn');
          return;
        }
        setInput('');
        if (res.message) {
          setMessages((prev) =>
            prev.some((m) => m.id === res.message.id) ? prev : [...prev, res.message]
          );
        }
      }
    );
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    sendMessage(input);
  };

  const handleInputChange = (val) => {
    setInput(val);
    if (!socket || !activeConversationId) return;
    socket.emit('chat:typing', {
      conversationId: activeConversationId,
      isTyping: val.trim().length > 0,
    });
    clearTimeout(typingTimerRef.current);
    typingTimerRef.current = setTimeout(() => {
      socket.emit('chat:typing', {
        conversationId: activeConversationId,
        isTyping: false,
      });
    }, 2000);
  };

  const handleToggleStatus = () => {
    if (!activeConversation || !socket || updatingStatus) return;
    const nextStatus = activeConversation.status === 'OPEN' ? 'CLOSED' : 'OPEN';
    setUpdatingStatus(true);
    socket.emit(
      'chat:update_status',
      { conversationId: activeConversation.id, status: nextStatus },
      (res) => {
        setUpdatingStatus(false);
        if (!res?.ok) {
          toast.error(res?.error || 'Không thể cập nhật trạng thái hội thoại');
          return;
        }
        toast.success(
          nextStatus === 'CLOSED'
            ? 'Đã đánh dấu hoàn tất cuộc trò chuyện'
            : 'Đã mở lại cuộc trò chuyện'
        );
      }
    );
  };

  return (
    <div className="space-y-4">
      {/* Page Title */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Hỗ trợ khách hàng trực tuyến</h1>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${
              connected
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                : 'border-amber-200 bg-amber-50 text-amber-700'
            }`}
          >
            {connected ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
            {connected ? 'Đã kết nối thời gian thực' : 'Đang kết nối lại...'}
          </span>
          {totalUnread > 0 && (
            <span className="rounded-full bg-red-600 px-2.5 py-1 text-xs font-semibold text-white">
              {totalUnread} chưa đọc
            </span>
          )}
        </div>
      </div>

      {/* 2-Pane Inbox Workspace */}
      <div className="card grid h-[calc(100vh-12.5rem)] min-h-[540px] grid-cols-1 overflow-hidden lg:grid-cols-12">
        {/* Left Pane: Conversation List */}
        <div className="flex flex-col border-b border-slate-200 bg-slate-50/60 lg:col-span-4 lg:border-b-0 lg:border-r">
          <div className="space-y-2.5 border-b border-slate-200 bg-white p-3.5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm tên khách, SĐT, nội dung..."
                className="input-base py-2 pl-9 text-xs"
              />
            </div>

            <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1 text-xs font-medium">
              {[
                { key: 'ALL', label: `Tất cả (${conversations.length})` },
                {
                  key: 'OPEN',
                  label: `Đang mở (${conversations.filter((c) => c.status === 'OPEN').length})`,
                },
                {
                  key: 'CLOSED',
                  label: `Đã đóng (${conversations.filter((c) => c.status === 'CLOSED').length})`,
                },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setStatusTab(tab.key)}
                  className={`rounded-md px-2 py-1.5 transition-colors ${
                    statusTab === tab.key
                      ? 'bg-white text-brand-700 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 divide-y divide-slate-100 overflow-y-auto">
            {loadingConversations && conversations.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400">
                Đang tải danh sách hội thoại...
              </div>
            ) : filteredConversations.length === 0 ? (
              <div className="flex flex-col items-center justify-center p-8 text-center">
                <MessageSquare className="h-9 w-9 text-slate-300" />
                <p className="mt-2 text-sm font-medium text-slate-600">Chưa có hội thoại nào</p>
                <p className="mt-1 text-xs text-slate-400">
                  Khi khách hàng nhắn tin từ trang /shop, hội thoại sẽ xuất hiện ngay tại đây.
                </p>
              </div>
            ) : (
              filteredConversations.map((conv) => {
                const isActive = conv.id === activeConversationId;
                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => setActiveConversationId(conv.id)}
                    className={`flex w-full items-start gap-3 px-4 py-3.5 text-left transition-colors ${
                      isActive
                        ? 'border-l-4 border-l-brand-600 bg-brand-50/70'
                        : 'bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-100 text-xs font-bold text-brand-700">
                      {conv.customerName?.slice(0, 2).toUpperCase() || 'KH'}
                      <span
                        className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-white ${
                          conv.status === 'OPEN' ? 'bg-emerald-500' : 'bg-slate-300'
                        }`}
                      />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-sm font-semibold text-slate-900">
                          {conv.customerName}
                        </p>
                        <span className="shrink-0 text-[11px] text-slate-400">
                          {formatTimeShort(conv.lastMessageAt)}
                        </span>
                      </div>

                      {conv.customerPhone && (
                        <p className="mt-0.5 text-[11px] text-slate-500">{conv.customerPhone}</p>
                      )}

                      <div className="mt-1 flex items-center justify-between gap-2">
                        <p className="truncate text-xs text-slate-500">
                          {conv.lastMessagePreview || 'Bắt đầu cuộc trò chuyện'}
                        </p>
                        {conv.unreadStaffCount > 0 && (
                          <span className="flex h-5 min-w-[20px] shrink-0 items-center justify-center rounded-full bg-red-600 px-1.5 text-[11px] font-bold text-white">
                            {conv.unreadStaffCount}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right Pane: Active Message Thread */}
        <div className="flex flex-col bg-white lg:col-span-8">
          {!activeConversation ? (
            <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
                <MessageSquare className="h-8 w-8" />
              </div>
              <h2 className="mt-4 text-base font-semibold text-slate-800">
                Chọn một cuộc trò chuyện để bắt đầu hỗ trợ
              </h2>
              <p className="mt-1 max-w-sm text-sm text-slate-500">
                Tin nhắn từ khách hàng trên trang bán hàng online sẽ cập nhật trực tiếp theo thời
                gian thực không cần tải lại trang.
              </p>
            </div>
          ) : (
            <>
              {/* Active Conversation Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-600 text-xs font-bold text-white">
                    {activeConversation.customerName?.slice(0, 2).toUpperCase() || 'KH'}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-sm font-bold text-slate-900">
                        {activeConversation.customerName}
                      </h2>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          activeConversation.status === 'OPEN'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {activeConversation.status === 'OPEN' ? 'Đang mở' : 'Đã hoàn tất'}
                      </span>
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                      {activeConversation.customerPhone && (
                        <span className="inline-flex items-center gap-1">
                          <Phone className="h-3 w-3" />
                          {activeConversation.customerPhone}
                        </span>
                      )}
                      {activeConversation.assignedUser && (
                        <span className="inline-flex items-center gap-1 text-brand-700">
                          <UserCheck className="h-3 w-3" />
                          Phụ trách: {activeConversation.assignedUser.fullName}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={updatingStatus || !connected}
                  onClick={handleToggleStatus}
                  className="btn-secondary py-1.5 text-xs"
                >
                  {activeConversation.status === 'OPEN' ? (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                      Đánh dấu hoàn tất
                    </>
                  ) : (
                    <>
                      <RotateCcw className="h-3.5 w-3.5" />
                      Mở lại hội thoại
                    </>
                  )}
                </button>
              </div>

              {/* Messages Feed */}
              <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50/70 p-5">
                {loadingMessages ? (
                  <p className="text-center text-xs text-slate-400">Đang tải tin nhắn...</p>
                ) : (
                  messages.map((msg) => {
                    if (msg.senderType === 'SYSTEM') {
                      return (
                        <div key={msg.id} className="flex justify-center">
                          <div className="max-w-[85%] rounded-full bg-slate-200/80 px-3.5 py-1 text-center text-[11px] text-slate-600">
                            {msg.content}
                          </div>
                        </div>
                      );
                    }

                    const isStaffMsg = msg.senderType === 'STAFF';
                    const isMe = isStaffMsg && msg.senderUserId === user?.id;

                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${isStaffMsg ? 'items-end' : 'items-start'}`}
                      >
                        <span className="mb-1 px-1 text-[11px] font-medium text-slate-500">
                          {isMe ? 'Bạn' : msg.senderName}
                          {isStaffMsg && !isMe ? ' (Nhân viên)' : ''}
                        </span>
                        <div
                          className={`max-w-[75%] whitespace-pre-wrap break-words rounded-2xl px-4 py-2.5 text-sm leading-relaxed shadow-2xs ${
                            isStaffMsg
                              ? 'rounded-br-sm bg-brand-600 text-white'
                              : 'rounded-bl-sm border border-slate-200 bg-white text-slate-800'
                          }`}
                        >
                          {msg.content}
                        </div>
                        <span className="mt-1 px-1 text-[10px] text-slate-400">
                          {formatMessageTime(msg.createdAt)}
                        </span>
                      </div>
                    );
                  })
                )}

                {customerTyping && (
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span className="inline-flex gap-1 rounded-full border border-slate-200 bg-white px-3 py-1.5">
                      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-brand-600" />
                      <span
                        className="h-1.5 w-1.5 animate-bounce rounded-full bg-brand-600"
                        style={{ animationDelay: '120ms' }}
                      />
                      <span
                        className="h-1.5 w-1.5 animate-bounce rounded-full bg-brand-600"
                        style={{ animationDelay: '240ms' }}
                      />
                    </span>
                    <span>{activeConversation.customerName} đang nhập...</span>
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>

              {/* Quick Replies Bar */}
              <div className="border-t border-slate-100 bg-white px-4 pt-2.5">
                <div className="flex items-center gap-1.5 overflow-x-auto pb-2">
                  <Sparkles className="h-3.5 w-3.5 shrink-0 text-brand-600" />
                  {QUICK_REPLIES.map((reply) => (
                    <button
                      key={reply}
                      type="button"
                      onClick={() => sendMessage(reply)}
                      disabled={!connected || sending}
                      className="shrink-0 rounded-full border border-brand-200 bg-brand-50/70 px-3 py-1 text-[11px] font-medium text-brand-700 transition-colors hover:bg-brand-100 disabled:opacity-50"
                    >
                      {reply}
                    </button>
                  ))}
                </div>
              </div>

              {/* Message Composer */}
              <form
                onSubmit={handleSubmit}
                className="flex items-center gap-2.5 border-t border-slate-200 bg-white px-4 py-3"
              >
                <input
                  type="text"
                  value={input}
                  onChange={(e) => handleInputChange(e.target.value)}
                  placeholder={`Trả lời ${activeConversation.customerName}...`}
                  maxLength={1000}
                  className="input-base flex-1"
                />
                <button
                  type="submit"
                  disabled={!input.trim() || sending || !connected}
                  className="btn-primary shrink-0 px-4"
                >
                  <Send className="h-4 w-4" />
                  <span className="hidden sm:inline">Gửi</span>
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
