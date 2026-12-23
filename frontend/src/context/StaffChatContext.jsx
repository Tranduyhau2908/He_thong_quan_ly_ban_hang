import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import api from '../services/api';
import { createChatSocket } from '../services/socket';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';

const StaffChatContext = createContext(null);

function mergeAndSortConversations(prev, updated) {
  const filtered = prev.filter((c) => c.id !== updated.id);
  return [updated, ...filtered].sort(
    (a, b) => new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime()
  );
}

export function StaffChatProvider({ children }) {
  const { isAuthenticated, token, user } = useAuth();
  const toast = useToast();

  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);
  const [conversations, setConversations] = useState([]);
  const [loadingConversations, setLoadingConversations] = useState(false);
  const [activeConversationId, setActiveConversationId] = useState(null);
  const activeConvRef = useRef(null);

  useEffect(() => {
    activeConvRef.current = activeConversationId;
  }, [activeConversationId]);

  const refreshConversations = useCallback(async () => {
    if (!isAuthenticated || !token) return;
    setLoadingConversations(true);
    try {
      const res = await api.get('/chat/conversations');
      setConversations(res.data?.data || []);
    } catch {
      // ignore silent refresh failure
    } finally {
      setLoadingConversations(false);
    }
  }, [isAuthenticated, token]);

  useEffect(() => {
    if (!isAuthenticated || !token || !user) {
      setConversations([]);
      setConnected(false);
      setSocket(null);
      return undefined;
    }

    refreshConversations();

    const s = createChatSocket({ token });
    setSocket(s);

    const onConnect = () => {
      setConnected(true);
      refreshConversations();
    };
    const onDisconnect = () => setConnected(false);

    const onConversationUpdated = (conv) => {
      if (!conv?.id) return;
      setConversations((prev) => mergeAndSortConversations(prev, conv));
    };

    const onCustomerAlert = ({ conversation, message }) => {
      if (!conversation?.id) return;
      // Only show toast alert if staff is not actively reading this exact conversation
      if (activeConvRef.current !== conversation.id) {
        const preview =
          message?.content?.length > 60
            ? `${message.content.slice(0, 57)}...`
            : message?.content || '';
        toast.info(`Tin nhắn mới từ ${conversation.customerName}: ${preview}`);
      }
    };

    s.on('connect', onConnect);
    s.on('disconnect', onDisconnect);
    s.on('chat:conversation_updated', onConversationUpdated);
    s.on('chat:customer_message_alert', onCustomerAlert);

    return () => {
      s.off('connect', onConnect);
      s.off('disconnect', onDisconnect);
      s.off('chat:conversation_updated', onConversationUpdated);
      s.off('chat:customer_message_alert', onCustomerAlert);
      s.disconnect();
      setSocket(null);
      setConnected(false);
    };
  }, [isAuthenticated, token, user, refreshConversations, toast]);

  const totalUnread = conversations.reduce((sum, c) => sum + (Number(c.unreadStaffCount) || 0), 0);

  return (
    <StaffChatContext.Provider
      value={{
        socket,
        connected,
        conversations,
        loadingConversations,
        totalUnread,
        refreshConversations,
        activeConversationId,
        setActiveConversationId,
      }}
    >
      {children}
    </StaffChatContext.Provider>
  );
}

export function useStaffChat() {
  const ctx = useContext(StaffChatContext);
  if (!ctx) {
    return {
      socket: null,
      connected: false,
      conversations: [],
      loadingConversations: false,
      totalUnread: 0,
      refreshConversations: () => {},
      activeConversationId: null,
      setActiveConversationId: () => {},
    };
  }
  return ctx;
}
