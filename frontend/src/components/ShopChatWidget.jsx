import { useState, useEffect, useRef, useCallback } from 'react';
import { MessageCircle, X, Send, Sparkles, UserRound, RotateCcw } from 'lucide-react';
import api from '../services/api';
import { createChatSocket } from '../services/socket';

const SESSION_STORAGE_KEY = 'mini_sales_chat_session_key';
const PROFILE_STORAGE_KEY = 'mini_sales_chat_profile';

const QUICK_QUESTIONS = [
  'Sản phẩm nào đang còn hàng sẵn ạ?',
  'Cho mình xin mã giảm giá đang áp dụng nhé!',
  'Hướng dẫn mình thanh toán chuyển khoản VietQR ạ',
];

function formatTime(iso) {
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

export default function ShopChatWidget() {
  const [open, setOpen] = useState(false);
  const [sessionKey, setSessionKey] = useState(() => localStorage.getItem(SESSION_STORAGE_KEY) || '');
  const [profile, setProfile] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(PROFILE_STORAGE_KEY) || '{}');
      const lastPhone = localStorage.getItem('mini_sales_shop_phone') || '';
      return {
        customerName: saved.customerName || '',
        customerPhone: saved.customerPhone || lastPhone || '',
      };
    } catch {
      return { customerName: '', customerPhone: '' };
    }
  });

  const [conversation, setConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [staffOnline, setStaffOnline] = useState(false);
  const [socketConnected, setSocketConnected] = useState(false);
  const [initializing, setInitializing] = useState(false);
  const [staffTyping, setStaffTyping] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [formError, setFormError] = useState('');

  const socketRef = useRef(null);
  const openRef = useRef(open);
  const messagesEndRef = useRef(null);
  const typingTimerRef = useRef(null);
  const staffTypingTimerRef = useRef(null);

  useEffect(() => {
    openRef.current = open;
  }, [open]);

  const scrollToBottom = useCallback(() => {
    setTimeout(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 40);
  }, []);

  useEffect(() => {
    if (open) {
      scrollToBottom();
    }
  }, [open, messages.length, staffTyping, scrollToBottom]);

  // Maintain persistent Socket.IO connection for the storefront visitor
  useEffect(() => {
    const initialKey = localStorage.getItem(SESSION_STORAGE_KEY) || undefined;
    const s = createChatSocket({ sessionKey: initialKey });
    socketRef.current = s;

    const handleConnect = () => {
      setSocketConnected(true);
      const savedKey = localStorage.getItem(SESSION_STORAGE_KEY);
      if (savedKey) {
        s.emit('chat:customer_init', { sessionKey: savedKey }, (res) => {
          if (res?.ok) {
            setConversation(res.conversation);
            setMessages(res.messages || []);
            setStaffOnline(Boolean(res.staffOnline?.online));
            if (!openRef.current) {
              setUnreadCount(res.conversation?.unreadCustomerCount || 0);
            } else if (res.conversation?.id) {
              s.emit('chat:customer_read', { conversationId: res.conversation.id });
              setUnreadCount(0);
            }
          }
        });
      }
    };

    const handleDisconnect = () => {
      setSocketConnected(false);
    };

    const handleStaffOnline = (info) => {
      setStaffOnline(Boolean(info?.online));
    };

    const handleNewMessage = ({ conversation: updatedConv, message }) => {
      if (updatedConv) setConversation(updatedConv);
      if (!message) return;

      setMessages((prev) => {
        if (prev.some((m) => m.id === message.id)) return prev;
        return [...prev, message];
      });

      if (message.senderType === 'STAFF') {
        setStaffTyping(false);
        if (openRef.current && updatedConv?.id) {
          s.emit('chat:customer_read', { conversationId: updatedConv.id });
          setUnreadCount(0);
        } else {
          setUnreadCount((c) => c + 1);
        }
      }
    };

    const handleTyping = ({ senderType, isTyping }) => {
      if (senderType !== 'STAFF') return;
      setStaffTyping(Boolean(isTyping));
      clearTimeout(staffTypingTimerRef.current);
      if (isTyping) {
        staffTypingTimerRef.current = setTimeout(() => setStaffTyping(false), 3500);
      }
    };

    s.on('connect', handleConnect);
    s.on('disconnect', handleDisconnect);
    s.on('chat:staff_online', handleStaffOnline);
    s.on('chat:new_message', handleNewMessage);
    s.on('chat:typing', handleTyping);

    return () => {
      clearTimeout(typingTimerRef.current);
      clearTimeout(staffTypingTimerRef.current);
      s.off('connect', handleConnect);
      s.off('disconnect', handleDisconnect);
      s.off('chat:staff_online', handleStaffOnline);
      s.off('chat:new_message', handleNewMessage);
      s.off('chat:typing', handleTyping);
      s.disconnect();
      socketRef.current = null;
    };
  }, []);

  const handleOpen = () => {
    setOpen(true);
    setUnreadCount(0);
    if (socketRef.current && !socketRef.current.connected) {
      socketRef.current.connect();
    }
    if (conversation?.id && socketRef.current?.connected) {
      socketRef.current.emit('chat:customer_read', { conversationId: conversation.id });
    }
  };

  const handleStartChat = async (e) => {
    e.preventDefault();
    const name = profile.customerName.trim();
    const phone = profile.customerPhone.trim();

    if (!name) {
      setFormError('Vui lòng nhập tên của bạn để bắt đầu');
      return;
    }
    if (phone && !/^[0-9+\s-]{8,20}$/.test(phone)) {
      setFormError('Số điện thoại không hợp lệ');
      return;
    }

    setFormError('');
    setInitializing(true);

    const applySessionResult = (res) => {
      const key = res.conversation.sessionKey;
      localStorage.setItem(SESSION_STORAGE_KEY, key);
      localStorage.setItem(
        PROFILE_STORAGE_KEY,
        JSON.stringify({ customerName: name, customerPhone: phone })
      );
      setSessionKey(key);
      setConversation(res.conversation);
      setMessages(res.messages || []);
      setStaffOnline(Boolean(res.staffOnline?.online));
      setUnreadCount(0);
    };

    const s = socketRef.current;
    if (s && s.connected) {
      s.emit(
        'chat:customer_init',
        {
          sessionKey: sessionKey || undefined,
          customerName: name,
          customerPhone: phone || null,
        },
        (res) => {
          setInitializing(false);
          if (!res?.ok) {
            setFormError(res?.error || 'Không thể khởi tạo cuộc trò chuyện');
            return;
          }
          applySessionResult(res);
        }
      );
      return;
    }

    // Fallback: create/resume session via REST API and force socket reconnection
    try {
      const apiRes = await api.post('/store/chat/session', {
        sessionKey: sessionKey || undefined,
        customerName: name,
        customerPhone: phone || null,
      });
      const data = apiRes.data?.data;
      if (data?.conversation) {
        applySessionResult(data);
        if (s && !s.connected) {
          s.connect();
        }
      } else {
        setFormError('Không thể khởi tạo cuộc trò chuyện, vui lòng thử lại');
      }
    } catch (err) {
      setFormError(
        err?.response?.data?.message ||
          'Không thể kết nối tới máy chủ chat. Hãy đảm bảo Backend đang chạy ở cổng 5000'
      );
    } finally {
      setInitializing(false);
    }
  };

  const sendMessageText = (text) => {
    const trimmed = String(text || '').trim();
    if (!trimmed || !conversation?.id || !socketRef.current || sending) return;

    setSending(true);
    socketRef.current.emit('chat:typing', {
      conversationId: conversation.id,
      isTyping: false,
    });

    socketRef.current.emit(
      'chat:send_message',
      { conversationId: conversation.id, content: trimmed },
      (res) => {
        setSending(false);
        if (res?.ok && res.message) {
          setInput('');
          setConversation(res.conversation);
          setMessages((prev) =>
            prev.some((m) => m.id === res.message.id) ? prev : [...prev, res.message]
          );
        }
      }
    );
  };

  const handleSubmitMessage = (e) => {
    e.preventDefault();
    sendMessageText(input);
  };

  const handleInputChange = (val) => {
    setInput(val);
    if (!conversation?.id || !socketRef.current) return;
    socketRef.current.emit('chat:typing', {
      conversationId: conversation.id,
      isTyping: val.trim().length > 0,
    });
    clearTimeout(typingTimerRef.current);
    typingTimerRef.current = setTimeout(() => {
      socketRef.current?.emit('chat:typing', {
        conversationId: conversation.id,
        isTyping: false,
      });
    }, 2000);
  };

  const handleResetSession = () => {
    localStorage.removeItem(SESSION_STORAGE_KEY);
    setSessionKey('');
    setConversation(null);
    setMessages([]);
    setUnreadCount(0);
    setStaffTyping(false);
  };

  const hasCustomerSent = messages.some((m) => m.senderType === 'CUSTOMER');

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col items-end">
      {/* Chat Window */}
      {open && (
        <div className="mb-3 flex h-[500px] max-h-[80vh] w-[360px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl border border-[#DCE5DD] bg-white shadow-2xl">
          {/* Header */}
          <div className="flex items-center justify-between bg-[#173B28] px-4 py-3 text-white">
            <div className="flex items-center gap-2.5">
              <div className="relative flex h-9 w-9 items-center justify-center rounded-full bg-white/15">
                <MessageCircle className="h-5 w-5" />
                <span
                  className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-[#173B28] ${
                    staffOnline ? 'bg-emerald-400' : 'bg-amber-300'
                  }`}
                />
              </div>
              <div className="leading-tight">
                <p className="text-sm font-bold tracking-wide">TIỆM NHỎ · Hỗ trợ trực tuyến</p>
                <p className="text-[11px] text-[#CBE2D2]">
                  {!socketConnected
                    ? 'Đang kết nối...'
                    : staffOnline
                      ? 'Nhân viên đang trực tuyến'
                      : 'Để lại tin nhắn, nhân viên sẽ trả lời ngay'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              {conversation && (
                <button
                  type="button"
                  onClick={handleResetSession}
                  title="Tạo cuộc trò chuyện mới"
                  className="rounded-lg p-1.5 text-white/75 transition-colors hover:bg-white/15 hover:text-white"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Đóng khung chat"
                className="rounded-lg p-1.5 text-white/80 transition-colors hover:bg-white/15 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Body: Onboarding Form OR Active Message Thread */}
          {!conversation ? (
            <form
              onSubmit={handleStartChat}
              className="flex flex-1 flex-col justify-between bg-[#FAF9F6] p-5"
            >
              <div className="space-y-4">
                <div className="rounded-xl border border-[#DFECDF] bg-[#F1F7F1] p-3.5 text-xs leading-relaxed text-[#254A34]">
                  <p className="font-semibold text-[#173B28]">Chào bạn đến với TIỆM NHỎ!</p>
                  <p className="mt-1">
                    Nhập tên của bạn để kết nối trực tiếp với nhân viên bán hàng qua chat thời gian
                    thực.
                  </p>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[#2A3B31]">
                    Tên của bạn <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={profile.customerName}
                    onChange={(e) => setProfile((p) => ({ ...p, customerName: e.target.value }))}
                    placeholder="VD: Nguyễn Minh Anh"
                    maxLength={100}
                    className="w-full rounded-xl border border-[#DEDCD4] bg-white px-3.5 py-2.5 text-sm text-[#17231C] placeholder:text-[#8E9B93] focus:border-[#173B28] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[#2A3B31]">
                    Số điện thoại <span className="text-[#7E8D84]">(không bắt buộc)</span>
                  </label>
                  <input
                    type="tel"
                    value={profile.customerPhone}
                    onChange={(e) => setProfile((p) => ({ ...p, customerPhone: e.target.value }))}
                    placeholder="VD: 0901234567"
                    maxLength={20}
                    className="w-full rounded-xl border border-[#DEDCD4] bg-white px-3.5 py-2.5 text-sm text-[#17231C] placeholder:text-[#8E9B93] focus:border-[#173B28] focus:outline-none"
                  />
                </div>

                {formError && (
                  <p className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-600">{formError}</p>
                )}
              </div>

              <button
                type="submit"
                disabled={initializing}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#173B28] py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#1E4D34] disabled:opacity-60"
              >
                <MessageCircle className="h-4 w-4" />
                {initializing ? 'Đang kết nối...' : 'Bắt đầu trò chuyện'}
              </button>
            </form>
          ) : (
            <>
              {/* Messages */}
              <div className="flex-1 space-y-3 overflow-y-auto bg-[#FAF9F6] p-4">
                {messages.map((msg) => {
                  if (msg.senderType === 'SYSTEM') {
                    return (
                      <div key={msg.id} className="flex justify-center">
                        <div className="max-w-[90%] rounded-xl bg-[#EAF2EB] px-3 py-1.5 text-center text-[11px] leading-relaxed text-[#2F533D]">
                          {msg.content}
                        </div>
                      </div>
                    );
                  }

                  const isCustomer = msg.senderType === 'CUSTOMER';
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isCustomer ? 'items-end' : 'items-start'}`}
                    >
                      {!isCustomer && (
                        <span className="mb-1 ml-1 inline-flex items-center gap-1 text-[11px] font-medium text-[#4D6356]">
                          <UserRound className="h-3 w-3 text-[#0D7C66]" />
                          {msg.senderName} · Nhân viên
                        </span>
                      )}
                      <div
                        className={`max-w-[82%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-sm leading-relaxed shadow-2xs ${
                          isCustomer
                            ? 'rounded-br-sm bg-[#173B28] text-white'
                            : 'rounded-bl-sm border border-[#E5E3DB] bg-white text-[#17231C]'
                        }`}
                      >
                        {msg.content}
                      </div>
                      <span className="mt-1 px-1 text-[10px] text-[#839188]">
                        {formatTime(msg.createdAt)}
                      </span>
                    </div>
                  );
                })}

                {!hasCustomerSent && (
                  <div className="space-y-1.5 pt-1">
                    <p className="inline-flex items-center gap-1 text-[11px] font-medium text-[#63746A]">
                      <Sparkles className="h-3 w-3" />
                      Câu hỏi gợi ý:
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {QUICK_QUESTIONS.map((q) => (
                        <button
                          key={q}
                          type="button"
                          onClick={() => sendMessageText(q)}
                          className="rounded-full border border-[#D4E2D6] bg-white px-3 py-1.5 text-left text-xs text-[#173B28] transition-colors hover:bg-[#EAF3EB]"
                        >
                          {q}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {staffTyping && (
                  <div className="flex items-center gap-2 text-xs text-[#556B5E]">
                    <span className="inline-flex gap-1 rounded-full border border-[#E5E3DB] bg-white px-3 py-1.5">
                      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#0D7C66]" />
                      <span
                        className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#0D7C66]"
                        style={{ animationDelay: '120ms' }}
                      />
                      <span
                        className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#0D7C66]"
                        style={{ animationDelay: '240ms' }}
                      />
                    </span>
                    <span>Nhân viên đang nhập...</span>
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>

              {/* Composer */}
              <form
                onSubmit={handleSubmitMessage}
                className="flex items-center gap-2 border-t border-[#E6E4DD] bg-white p-3"
              >
                <input
                  type="text"
                  value={input}
                  onChange={(e) => handleInputChange(e.target.value)}
                  placeholder="Nhập tin nhắn cần hỗ trợ..."
                  maxLength={1000}
                  className="flex-1 rounded-full border border-[#DFDDD5] bg-[#F8F7F4] px-3.5 py-2 text-sm text-[#17231C] placeholder:text-[#86948B] focus:border-[#173B28] focus:bg-white focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!input.trim() || sending || !socketConnected}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#173B28] text-white transition-colors hover:bg-[#1E4D34] disabled:cursor-not-allowed disabled:opacity-45"
                  aria-label="Gửi tin nhắn"
                >
                  <Send className="h-4 w-4" />
                </button>
              </form>
            </>
          )}
        </div>
      )}

      {/* Floating Toggle Button */}
      <button
        type="button"
        onClick={open ? () => setOpen(false) : handleOpen}
        className="group relative flex items-center gap-2.5 rounded-full bg-[#173B28] px-4 py-3 text-sm font-semibold text-white shadow-lg transition-all hover:bg-[#1E4D34] hover:shadow-xl"
      >
        <span className="relative flex h-5 w-5 items-center justify-center">
          {open ? <X className="h-5 w-5" /> : <MessageCircle className="h-5 w-5" />}
          {!open && staffOnline && (
            <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#173B28] bg-emerald-400" />
          )}
        </span>
        <span className="hidden sm:inline">{open ? 'Đóng chat' : 'Chat với nhân viên'}</span>

        {!open && unreadCount > 0 && (
          <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-red-500 px-1.5 text-[11px] font-bold text-white shadow-xs">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>
    </div>
  );
}
