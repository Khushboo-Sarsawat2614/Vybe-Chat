import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Archive,
  ArrowLeft,
  BarChart3,
  BellOff,
  Bot,
  Check,
  CheckCheck,
  Copy,
  Edit3,
  Hash,
  Info,
  LogOut,
  MessageSquarePlus,
  Pin,
  Plus,
  RefreshCw,
  Reply,
  Search,
  Send,
  Smile,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AiAssistantModal } from '../components/chat/AiAssistantModal';
import { PollsPanel } from '../components/chat/PollsPanel';
import { RoomModal } from '../components/chat/RoomModal';
import { SocialDrawer } from '../components/chat/SocialDrawer';
import {
  LivingEffectsOverlay,
  type LivingEffectEvent,
} from '../components/living-ui/LivingEffectsOverlay';
import { NotificationBell } from '../components/living-ui/NotificationBell';
import { UniverseStage } from '../components/living-ui/UniverseStage';
import { VybeLogo } from '../components/living-ui/VybeLogo';
import { Avatar } from '../components/ui/Avatar';
import { Badge } from '../components/ui/Badge';
import { SegmentedControl } from '../components/ui/SegmentedControl';
import { MOOD_DEFINITIONS } from '../config/themes';
import { UNIVERSE_ENVIRONMENTS } from '../config/universes';
import { chatApi } from '../services/chatApi';
import { socialApi } from '../services/socialApi';
import { connectSocket, emitSocketWithAck, getSocket } from '../services/socket';
import { useAuthStore } from '../store/authStore';
import type { ChatMessage, ConversationSummary } from '../types/chat';
import type { MoodType } from '../types/vybe';
import { playVybeChime } from '../utils/sound';

const QUICK_EMOJIS = ['✨', '🔥', '💜', '🚀', '🎧', '🌙', '😂', '🫶'];
const REACTION_EMOJIS = ['❤️', '🔥', '🎉', '✨', '😂', '🫶'];

function makeClientNonce() {
  return `vybe_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function ChatPage() {
  const { conversationId: routeConvId } = useParams<{ conversationId?: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const reducedMotion = useAuthStore((s) => s.reducedMotion);
  const saveMood = useAuthStore((s) => s.saveMood);

  const [filter, setFilter] = useState<'all' | 'pinned' | 'archived'>('all');
  const [listSearch, setListSearch] = useState('');
  const [activeId, setActiveId] = useState<string | null>(routeConvId || null);
  const [socialOpen, setSocialOpen] = useState(false);
  const [roomModalOpen, setRoomModalOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [socketConnected, setSocketConnected] = useState(false);

  // Message state
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);

  // In-room search
  const [roomSearchOpen, setRoomSearchOpen] = useState(false);
  const [roomSearchQuery, setRoomSearchQuery] = useState('');

  // Composer state
  const [draft, setDraft] = useState('');
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [editingMsg, setEditingMsg] = useState<ChatMessage | null>(null);
  const [effectTag, setEffectTag] = useState<'hearts' | 'confetti' | 'sparkle' | undefined>(
    undefined,
  );
  const [emojiTrayOpen, setEmojiTrayOpen] = useState(false);
  const [moodMenuOpen, setMoodMenuOpen] = useState(false);
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [pollsOpen, setPollsOpen] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [inviteFriendOpen, setInviteFriendOpen] = useState(false);
  const [typingUsers, setTypingUsers] = useState<Record<string, { name: string; expiresAt: number }>>({});
  const [effectEvents, setEffectEvents] = useState<LivingEffectEvent[]>([]);

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const lastTypingEmitRef = useRef<number>(0);
  const typingStopTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const triggerEffect = useCallback((kind: 'hearts' | 'confetti' | 'sparkle') => {
    const id = `eff_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setEffectEvents((prev) => [...prev.slice(-4), { id, kind }]);
    setTimeout(() => {
      setEffectEvents((prev) => prev.filter((e) => e.id !== id));
    }, 1700);
  }, []);

  const detectEffectFromEmoji = (emoji: string): 'hearts' | 'confetti' | 'sparkle' | null => {
    if (['❤️', '💖', '🫶', '💜'].includes(emoji)) return 'hearts';
    if (['🎉', '🥳', '🔥', '🚀'].includes(emoji)) return 'confetti';
    if (['✨', '🌟'].includes(emoji)) return 'sparkle';
    return null;
  };

  useEffect(() => {
    if (routeConvId) setActiveId(routeConvId);
  }, [routeConvId]);

  const { data: conversations = [], refetch: refetchConversations } = useQuery({
    queryKey: ['conversations', filter],
    queryFn: () => chatApi.listConversations(filter),
  });

  const { data: friendsData } = useQuery({
    queryKey: ['social-friends'],
    queryFn: socialApi.listFriends,
    enabled: inviteFriendOpen,
  });

  const activeConversation: ConversationSummary | undefined = useMemo(
    () => conversations.find((c) => c.id === activeId),
    [conversations, activeId],
  );

  const loadMessages = useCallback(
    async (convId: string, search?: string) => {
      setLoadingMessages(true);
      try {
        const res = await chatApi.getMessages(convId, {
          limit: 35,
          search: search?.trim() || undefined,
        });
        setMessages(res.messages);
        setNextCursor(res.nextCursor);
        setHasMore(res.hasMore);
        if (!search) {
          await chatApi.markRead(convId).catch(() => undefined);
          await emitSocketWithAck('message:read', { conversationId: convId });
          await queryClient.invalidateQueries({ queryKey: ['conversations'] });
        }
      } finally {
        setLoadingMessages(false);
      }
    },
    [queryClient],
  );

  useEffect(() => {
    if (!activeId) {
      setMessages([]);
      return;
    }
    const timer = setTimeout(() => {
      void loadMessages(activeId, roomSearchOpen ? roomSearchQuery : undefined);
    }, roomSearchOpen ? 250 : 0);
    return () => clearTimeout(timer);
  }, [activeId, loadMessages, roomSearchOpen, roomSearchQuery]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
  }, [messages.length, reducedMotion]);

  // Socket.io lifecycle and real-time listeners
  useEffect(() => {
    const sock = connectSocket();
    if (!sock) return;

    const handleConnect = () => {
      setSocketConnected(true);
      if (activeId) {
        void emitSocketWithAck('conversation:join', { conversationId: activeId });
        void loadMessages(activeId);
      }
    };

    const handleDisconnect = () => {
      setSocketConnected(false);
    };

    const handleNewMessage = (incoming: ChatMessage) => {
      if (incoming.conversationId === activeId) {
        setMessages((prev) => {
          const withoutOptimistic = prev.filter(
            (m) =>
              m.id !== incoming.id &&
              (!incoming.clientNonce || m.clientNonce !== incoming.clientNonce),
          );
          return [...withoutOptimistic, incoming];
        });
        if (
          incoming.effectTag === 'hearts' ||
          incoming.effectTag === 'confetti' ||
          incoming.effectTag === 'sparkle'
        ) {
          triggerEffect(incoming.effectTag);
        }
        if (incoming.senderId !== user?.id) {
          playVybeChime(
            user?.theme?.soundEnabled ?? true,
            587.33,
            user?.theme?.notificationSound ?? 'vybe-chime',
          );
          void emitSocketWithAck('message:read', { conversationId: incoming.conversationId });
        }
      }
      void refetchConversations();
    };

    const handleUpdatedMessage = (updated: ChatMessage) => {
      if (updated.conversationId === activeId) {
        setMessages((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
      }
    };

    const handleDeletedMessage = (deleted: ChatMessage) => {
      if (deleted.conversationId === activeId) {
        setMessages((prev) => prev.map((m) => (m.id === deleted.id ? deleted : m)));
      }
      void refetchConversations();
    };

    const handlePresence = () => {
      void refetchConversations();
    };

    const handleMoodOrUniverse = () => {
      void refetchConversations();
    };

    const handleTypingUpdate = (payload: {
      conversationId: string;
      userId: string;
      displayName: string;
      isTyping: boolean;
    }) => {
      if (payload.conversationId !== activeId || payload.userId === user?.id) return;
      setTypingUsers((prev) => {
        const next = { ...prev };
        if (payload.isTyping) {
          next[payload.userId] = { name: payload.displayName, expiresAt: Date.now() + 4000 };
        } else {
          delete next[payload.userId];
        }
        return next;
      });
    };

    const handleReactionUpdate = (payload: {
      conversationId: string;
      messageId: string;
      reactions: Array<{ id: string; emoji: string; userId: string }>;
      emoji: string;
      action: 'added' | 'removed';
    }) => {
      if (payload.conversationId !== activeId) return;
      setMessages((prev) =>
        prev.map((m) => (m.id === payload.messageId ? { ...m, reactions: payload.reactions } : m)),
      );
      if (payload.action === 'added') {
        const eff = detectEffectFromEmoji(payload.emoji);
        if (eff) triggerEffect(eff);
      }
    };

    const handleConversationRead = (payload: {
      conversationId: string;
      userId: string;
      lastReadMessageId: string | null;
    }) => {
      if (payload.conversationId !== activeId || payload.userId === user?.id) return;
      setMessages((prev) =>
        prev.map((m) => {
          if (m.senderId !== user?.id) return m;
          const alreadyRead = m.readReceipts.some((r) => r.userId === payload.userId);
          if (alreadyRead) return m;
          return {
            ...m,
            readReceipts: [
              ...m.readReceipts,
              { userId: payload.userId, readAt: new Date().toISOString() },
            ],
          };
        }),
      );
    };

    setSocketConnected(sock.connected);
    sock.on('connect', handleConnect);
    sock.on('disconnect', handleDisconnect);
    sock.on('message:new', handleNewMessage);
    sock.on('message:updated', handleUpdatedMessage);
    sock.on('message:deleted', handleDeletedMessage);
    sock.on('presence:update', handlePresence);
    sock.on('mood:update', handleMoodOrUniverse);
    sock.on('conversation:universe', handleMoodOrUniverse);
    sock.on('typing:update', handleTypingUpdate);
    sock.on('message:reaction', handleReactionUpdate);
    sock.on('conversation:read', handleConversationRead);

    return () => {
      sock.off('connect', handleConnect);
      sock.off('disconnect', handleDisconnect);
      sock.off('message:new', handleNewMessage);
      sock.off('message:updated', handleUpdatedMessage);
      sock.off('message:deleted', handleDeletedMessage);
      sock.off('presence:update', handlePresence);
      sock.off('mood:update', handleMoodOrUniverse);
      sock.off('conversation:universe', handleMoodOrUniverse);
      sock.off('typing:update', handleTypingUpdate);
      sock.off('message:reaction', handleReactionUpdate);
      sock.off('conversation:read', handleConversationRead);
    };
  }, [
    activeId,
    loadMessages,
    refetchConversations,
    triggerEffect,
    user?.id,
    user?.theme?.notificationSound,
    user?.theme?.soundEnabled,
  ]);

  useEffect(() => {
    const interval = setInterval(() => {
      const now = Date.now();
      setTypingUsers((prev) => {
        const entries = Object.entries(prev).filter(([, v]) => v.expiresAt > now);
        if (entries.length === Object.keys(prev).length) return prev;
        return Object.fromEntries(entries);
      });
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const selectConversation = (id: string) => {
    setActiveId(id);
    setReplyTo(null);
    setEditingMsg(null);
    setRoomSearchOpen(false);
    setRoomSearchQuery('');
    navigate(`/chat/${id}`);
  };

  const handleLoadOlder = async () => {
    if (!activeId || !nextCursor || loadingOlder) return;
    setLoadingOlder(true);
    try {
      const res = await chatApi.getMessages(activeId, { cursor: nextCursor, limit: 35 });
      setMessages((prev) => [...res.messages, ...prev]);
      setNextCursor(res.nextCursor);
      setHasMore(res.hasMore);
    } finally {
      setLoadingOlder(false);
    }
  };

  const handleDraftChange = (value: string) => {
    setDraft(value);
    const sock = getSocket();
    if (!sock || !sock.connected || !activeId) return;

    const now = Date.now();
    if (value.trim() && now - lastTypingEmitRef.current > 1800) {
      lastTypingEmitRef.current = now;
      sock.emit('typing:start', { conversationId: activeId });
    }

    if (typingStopTimerRef.current) clearTimeout(typingStopTimerRef.current);
    if (!value.trim()) {
      sock.emit('typing:stop', { conversationId: activeId });
    } else {
      typingStopTimerRef.current = setTimeout(() => {
        sock.emit('typing:stop', { conversationId: activeId });
      }, 2500);
    }
  };

  const handleToggleReaction = async (messageId: string, emoji: string) => {
    const ack = await emitSocketWithAck<{
      messageId: string;
      reactions: Array<{ id: string; emoji: string; userId: string }>;
      action: 'added' | 'removed';
    }>('reaction:toggle', { messageId, emoji });

    if (ack.ok && ack.data) {
      setMessages((prev) =>
        prev.map((m) => (m.id === messageId ? { ...m, reactions: ack.data!.reactions } : m)),
      );
      if (ack.data.action === 'added') {
        const eff = detectEffectFromEmoji(emoji);
        if (eff) triggerEffect(eff);
      }
      return;
    }

    const res = await chatApi.toggleReaction(messageId, emoji);
    setMessages((prev) =>
      prev.map((m) => (m.id === messageId ? { ...m, reactions: res.reactions } : m)),
    );
    if (res.action === 'added') {
      const eff = detectEffectFromEmoji(emoji);
      if (eff) triggerEffect(eff);
    }
  };

  const handleSubmitMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeId || !draft.trim() || !user) return;
    getSocket()?.emit('typing:stop', { conversationId: activeId });

    const text = draft.trim();
    setDraft('');

    if (editingMsg) {
      const targetId = editingMsg.id;
      setEditingMsg(null);
      const updated = await chatApi.editMessage(targetId, text);
      setMessages((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
      return;
    }

    const clientNonce = makeClientNonce();
    const optimistic: ChatMessage = {
      id: `opt_${clientNonce}`,
      clientNonce,
      conversationId: activeId,
      senderId: user.id,
      type: 'TEXT',
      content: text,
      isPinned: false,
      isEdited: false,
      editedAt: null,
      deletedAt: null,
      effectTag: effectTag ?? null,
      createdAt: new Date().toISOString(),
      sender: {
        id: user.id,
        username: user.username,
        profile: {
          displayName: user.profile?.displayName || user.username,
          avatarUrl: user.profile?.avatarUrl || null,
          primaryColor: user.profile?.primaryColor || '#7C3AED',
        },
        mood: user.mood
          ? { currentMood: user.mood.currentMood, customEmoji: user.mood.customEmoji }
          : null,
      },
      replyTo: replyTo
        ? {
            id: replyTo.id,
            content: replyTo.content,
            deletedAt: replyTo.deletedAt,
            sender: {
              id: replyTo.sender.id,
              username: replyTo.sender.username,
              profile: { displayName: replyTo.sender.profile?.displayName || replyTo.sender.username },
            },
          }
        : null,
      reactions: [],
      readReceipts: [],
      optimisticStatus: 'sending',
    };

    const replyId = replyTo?.id;
    const chosenEffect = effectTag;
    setReplyTo(null);
    setEffectTag(undefined);
    setMessages((prev) => [...prev, optimistic]);

    try {
      let confirmed: ChatMessage | undefined;
      if (socketConnected) {
        const ack = await emitSocketWithAck<{ message: ChatMessage }>('message:send', {
          conversationId: activeId,
          content: text,
          clientNonce,
          replyToId: replyId,
          effectTag: chosenEffect,
        });
        if (!ack.ok) throw new Error(ack.error || 'Failed to send message');
        confirmed = ack.data?.message;
      } else {
        const res = await chatApi.sendMessage(activeId, {
          content: text,
          clientNonce,
          replyToId: replyId,
          effectTag: chosenEffect,
        });
        confirmed = res.message;
      }

      if (confirmed) {
        setMessages((prev) =>
          prev.map((m) => (m.clientNonce === clientNonce ? confirmed! : m)),
        );
      }
      void refetchConversations();
    } catch {
      setMessages((prev) =>
        prev.map((m) =>
          m.clientNonce === clientNonce ? { ...m, optimisticStatus: 'failed' } : m,
        ),
      );
    }
  };

  const handleRetryOptimistic = async (failedMsg: ChatMessage) => {
    if (!activeId || !failedMsg.content) return;
    setMessages((prev) =>
      prev.map((m) => (m.id === failedMsg.id ? { ...m, optimisticStatus: 'sending' } : m)),
    );
    try {
      const res = await chatApi.sendMessage(activeId, {
        content: failedMsg.content,
        clientNonce: failedMsg.clientNonce || undefined,
      });
      setMessages((prev) => prev.map((m) => (m.id === failedMsg.id ? res.message : m)));
    } catch {
      setMessages((prev) =>
        prev.map((m) => (m.id === failedMsg.id ? { ...m, optimisticStatus: 'failed' } : m)),
      );
    }
  };

  const handleDeleteMsg = async (msgId: string) => {
    const deleted = await chatApi.deleteMessage(msgId);
    setMessages((prev) => prev.map((m) => (m.id === deleted.id ? deleted : m)));
  };

  const handlePinMsg = async (msgId: string) => {
    const updated = await chatApi.togglePinMessage(msgId);
    setMessages((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
  };

  const handleToggleConvPref = async (patch: {
    isPinned?: boolean;
    isMuted?: boolean;
    isArchived?: boolean;
    universeTheme?: string;
  }) => {
    if (!activeId) return;
    await chatApi.updatePreferences(activeId, patch);
    await refetchConversations();
  };

  const getMessageMotionProps = () => {
    const mode = user?.theme?.messageAnimation || 'spring-glide';
    if (reducedMotion || mode === 'none') {
      return { initial: false as const };
    }
    if (mode === 'fade-pop') {
      return {
        initial: { opacity: 0, scale: 0.94 },
        animate: { opacity: 1, scale: 1 },
        transition: { duration: 0.18 },
      };
    }
    if (mode === 'slide-warp') {
      return {
        initial: { opacity: 0, x: 18 },
        animate: { opacity: 1, x: 0 },
        transition: { duration: 0.22 },
      };
    }
    return {
      initial: { opacity: 0, y: 10 },
      animate: { opacity: 1, y: 0 },
      transition: { type: 'spring' as const, stiffness: 360, damping: 28 },
    };
  };

  const handleCopyInviteCode = async (code: string) => {
    await navigator.clipboard.writeText(code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
  };

  const filteredConversations = useMemo(() => {
    if (!listSearch.trim()) return conversations;
    const q = listSearch.toLowerCase();
    return conversations.filter((c) => c.name.toLowerCase().includes(q));
  }, [conversations, listSearch]);

  const pinnedMessages = useMemo(
    () => messages.filter((m) => m.isPinned && !m.deletedAt),
    [messages],
  );

  const bubbleClass = (isMine: boolean) => {
    const style = user?.theme?.bubbleStyle || 'glass-glow';
    if (style === 'neon-pill') {
      return isMine
        ? 'rounded-3xl bg-gradient-to-r from-[var(--vybe-primary)] to-[var(--vybe-accent)] text-white shadow-vybe-glow'
        : 'rounded-3xl vybe-panel-solid';
    }
    if (style === 'cyber-angled') {
      return isMine
        ? 'rounded-tl-2xl rounded-br-2xl rounded-tr-sm rounded-bl-sm bg-[var(--vybe-primary)] text-white border border-[var(--vybe-accent)]/60'
        : 'rounded-tr-2xl rounded-bl-2xl rounded-tl-sm rounded-br-sm vybe-panel-solid';
    }
    if (style === 'minimal-flat') {
      return isMine
        ? 'rounded-2xl bg-[var(--vybe-primary)] text-white'
        : 'rounded-2xl bg-[var(--vybe-surface-alt)] border border-[var(--vybe-border)]';
    }
    return isMine
      ? 'rounded-2xl rounded-br-sm bg-gradient-to-br from-[var(--vybe-primary)] to-[color-mix(in_srgb,var(--vybe-primary)_45%,var(--vybe-accent)_55%)] text-white shadow-vybe-glow'
      : 'rounded-2xl rounded-bl-sm vybe-panel-solid';
  };

  const renderSpaceDetailsBody = () => {
    if (!activeConversation) return null;
    return (
      <>
        <div className="flex items-center justify-between border-b border-[var(--vybe-border)] pb-3">
          <h2 className="font-mono text-xs font-bold uppercase tracking-wider">Space Details</h2>
          <button
            type="button"
            onClick={() => setInfoOpen(false)}
            aria-label="Close space details"
            className="rounded-lg p-1 text-[var(--vybe-muted)] hover:bg-[var(--vybe-hover)] hover:text-[var(--vybe-text)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 flex-1 space-y-5 overflow-y-auto text-xs">
          {activeConversation.description && (
            <p className="leading-relaxed text-[var(--vybe-muted)]">
              {activeConversation.description}
            </p>
          )}

          {(activeConversation.type === 'DIRECT' ||
            ['OWNER', 'ADMIN', 'MODERATOR'].includes(activeConversation.myRole)) && (
            <div className="vybe-inset rounded-2xl p-3">
              <label className="mb-1.5 block font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--vybe-muted)]">
                Room Universe
              </label>
              <select
                value={activeConversation.universeTheme}
                onChange={(e) => void handleToggleConvPref({ universeTheme: e.target.value })}
                className="vybe-input px-2.5 py-2 text-xs"
              >
                {Object.values(UNIVERSE_ENVIRONMENTS).map((env) => (
                  <option key={env.id} value={env.id}>
                    {env.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {activeConversation.inviteCode && (
            <div className="vybe-inset rounded-2xl p-3">
              <p className="font-mono text-[10px] uppercase tracking-wider text-[var(--vybe-muted)]">
                Invite Code
              </p>
              <div className="mt-1.5 flex items-center justify-between">
                <code className="font-mono text-sm font-bold text-[var(--vybe-accent)]">
                  {activeConversation.inviteCode}
                </code>
                <button
                  type="button"
                  onClick={() => void handleCopyInviteCode(activeConversation.inviteCode!)}
                  className="inline-flex items-center gap-1 rounded-lg bg-[var(--vybe-hover)] px-2.5 py-1 text-[11px] font-medium"
                >
                  <Copy className="h-3 w-3" /> {copiedCode ? 'Copied' : 'Copy'}
                </button>
              </div>
            </div>
          )}

          {activeConversation.type !== 'DIRECT' && (
            <div>
              <button
                type="button"
                onClick={() => setInviteFriendOpen((o) => !o)}
                className="vybe-inset flex w-full items-center justify-center gap-1.5 rounded-xl py-2 font-medium transition hover:border-[var(--vybe-accent)]"
              >
                <UserPlus className="h-3.5 w-3.5 text-[var(--vybe-accent)]" /> Invite Friends
              </button>
              {inviteFriendOpen && friendsData && (
                <div className="mt-2 space-y-1.5 rounded-xl border border-[var(--vybe-border)] p-2">
                  {friendsData.friends.map((f) => (
                    <div key={f.id} className="flex items-center justify-between py-1">
                      <span>{f.displayName}</span>
                      <button
                        type="button"
                        onClick={async () => {
                          await chatApi.inviteMembers(activeConversation.id, [f.id]);
                          setInviteFriendOpen(false);
                          await refetchConversations();
                        }}
                        className="rounded-lg bg-[color-mix(in_srgb,var(--vybe-primary)_26%,transparent)] px-2 py-0.5 text-[11px] font-medium"
                      >
                        Add
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <div>
            <p className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--vybe-muted)]">
              Members ({activeConversation.participants.length})
            </p>
            <div className="space-y-2">
              {activeConversation.participants.map((p) => (
                <div
                  key={p.id}
                  className="vybe-inset flex items-center justify-between rounded-xl px-3 py-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`h-2 w-2 shrink-0 rounded-full ${
                        p.isOnline ? 'bg-emerald-400' : 'bg-slate-500'
                      }`}
                    />
                    <span className="truncate">
                      {p.displayName} {p.moodEmoji}
                    </span>
                  </div>
                  <span className="font-mono text-[10px] text-[var(--vybe-muted)]">{p.role}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-2 border-t border-[var(--vybe-border)] pt-3">
          <button
            type="button"
            onClick={() =>
              void handleToggleConvPref({ isArchived: !activeConversation.isArchived })
            }
            className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--vybe-border)] py-2 text-xs text-[var(--vybe-muted)] transition hover:bg-[var(--vybe-hover)]"
          >
            <Archive className="h-3.5 w-3.5" />
            {activeConversation.isArchived ? 'Unarchive' : 'Archive Conversation'}
          </button>
          {activeConversation.type !== 'DIRECT' && (
            <button
              type="button"
              onClick={async () => {
                await chatApi.leaveRoom(activeConversation.id);
                setActiveId(null);
                navigate('/chat');
                await refetchConversations();
              }}
              className="vybe-alert-danger flex w-full items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-medium"
            >
              <LogOut className="h-3.5 w-3.5" /> Leave Room
            </button>
          )}
        </div>
      </>
    );
  };

  return (
    <div className="flex h-screen overflow-hidden">
      {/* LEFT CHANNEL RAIL */}
      <aside
        className={`vybe-panel-solid flex h-full w-full shrink-0 flex-col border-r border-[var(--vybe-border)] md:w-80 lg:w-[340px] ${
          activeId ? 'hidden md:flex' : 'flex'
        }`}
      >
        <div className="flex items-center justify-between border-b border-[var(--vybe-border)] px-4 py-3.5">
          <div className="flex items-center gap-2">
            <Link
              to="/dashboard"
              title="Back to Dashboard"
              aria-label="Back to Dashboard"
              className="rounded-xl p-1.5 text-[var(--vybe-muted)] transition hover:bg-[var(--vybe-hover)] hover:text-[var(--vybe-text)]"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <VybeLogo size="sm" />
          </div>

          <div className="flex items-center gap-1.5">
            <Badge tone={socketConnected ? 'success' : 'warn'} mono>
              {socketConnected ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
              {socketConnected ? 'Live' : 'Sync'}
            </Badge>
            <button
              type="button"
              onClick={() => setSocialOpen(true)}
              title="Friends & Requests"
              aria-label="Friends and requests"
              className="vybe-inset rounded-xl p-2 transition hover:border-[var(--vybe-accent)]"
            >
              <Users className="h-4 w-4 text-[var(--vybe-accent)]" />
            </button>
            <button
              type="button"
              onClick={() => setRoomModalOpen(true)}
              title="Create or Join Room"
              aria-label="Create or join room"
              className="vybe-btn-primary rounded-xl p-2"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Search & Filter */}
        <div className="space-y-2.5 border-b border-[var(--vybe-border)] p-3.5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--vybe-muted)]" />
            <input
              type="search"
              value={listSearch}
              onChange={(e) => setListSearch(e.target.value)}
              placeholder="Filter conversations…"
              className="vybe-input py-2 pl-8 pr-3 text-xs"
            />
          </div>

          <SegmentedControl<'all' | 'pinned' | 'archived'>
            layoutId="chat-filter-pill"
            fullWidth
            value={filter}
            onChange={setFilter}
            options={[
              { id: 'all', label: 'All' },
              { id: 'pinned', label: 'Pinned' },
              { id: 'archived', label: 'Archived' },
            ]}
          />
        </div>

        {/* Conversation List */}
        <div className="flex-1 space-y-1 overflow-y-auto p-2.5">
          {filteredConversations.length ? (
            filteredConversations.map((conv) => {
              const selected = conv.id === activeId;
              const otherOnline = conv.participants.some((p) => p.id !== user?.id && p.isOnline);
              return (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => selectConversation(conv.id)}
                  className={`relative flex w-full items-center gap-3 rounded-xl p-3 text-left transition ${
                    selected
                      ? 'bg-[color-mix(in_srgb,var(--vybe-primary)_16%,transparent)] ring-1 ring-[color-mix(in_srgb,var(--vybe-accent)_45%,transparent)]'
                      : 'hover:bg-[var(--vybe-hover)]'
                  }`}
                >
                  {selected && (
                    <span className="absolute bottom-2.5 left-0 top-2.5 w-1 rounded-r-full bg-[var(--vybe-accent)]" />
                  )}
                  <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[var(--vybe-primary)] to-[var(--vybe-accent)] font-display text-xs font-bold text-white">
                    {conv.type === 'DIRECT' ? (
                      conv.name.slice(0, 2).toUpperCase()
                    ) : (
                      <Hash className="h-4 w-4" />
                    )}
                    {otherOnline && (
                      <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-[var(--vybe-bg)] bg-emerald-400" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-display text-sm font-semibold">
                        {conv.isPinned && '📌 '}
                        {conv.name}
                      </span>
                      {conv.unreadCount > 0 && (
                        <span className="rounded-full bg-[var(--vybe-primary)] px-2 py-0.5 font-mono text-[10px] font-bold text-white">
                          {conv.unreadCount}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-xs text-[var(--vybe-muted)]">
                      {conv.lastMessage?.content || `${conv.universeTheme} space`}
                    </p>
                  </div>
                </button>
              );
            })
          ) : (
            <div className="mt-6 rounded-2xl border border-dashed border-[var(--vybe-border)] p-6 text-center text-xs text-[var(--vybe-muted)]">
              <MessageSquarePlus className="mx-auto mb-2 h-7 w-7 text-[var(--vybe-accent)] opacity-80" />
              <p className="font-semibold text-[var(--vybe-text)]">No conversations yet</p>
              <p className="mt-1">Add a friend or create a Universe Room to begin chatting.</p>
              <div className="mt-4 flex justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setSocialOpen(true)}
                  className="vybe-inset rounded-xl px-3 py-1.5 text-xs font-medium"
                >
                  Friends
                </button>
                <button
                  type="button"
                  onClick={() => setRoomModalOpen(true)}
                  className="vybe-btn-primary rounded-xl px-3 py-1.5 text-xs"
                >
                  New Room
                </button>
              </div>
            </div>
          )}
        </div>
      </aside>

      {/* CENTER STAGE: ACTIVE CHAT */}
      <main
        className={`relative flex min-w-0 flex-1 flex-col ${!activeId ? 'hidden md:flex' : 'flex'}`}
      >
        {activeConversation ? (
          <>
            <UniverseStage preset={activeConversation.universeTheme} />

            {/* Room Top Bar */}
            <header className="relative z-20 flex items-center justify-between gap-2 border-b border-[var(--vybe-border)] bg-[var(--vybe-bg)]/80 px-3 py-3 backdrop-blur-xl sm:px-6">
              <div className="flex min-w-0 items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setActiveId(null);
                    navigate('/chat');
                  }}
                  aria-label="Back to conversations"
                  className="rounded-xl p-1.5 text-[var(--vybe-muted)] hover:bg-[var(--vybe-hover)] md:hidden"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>

                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h1 className="truncate font-display text-base font-bold sm:text-lg">
                      {activeConversation.name}
                    </h1>
                    <Badge tone="accent" mono className="hidden sm:inline-flex">
                      {activeConversation.universeTheme}
                    </Badge>
                  </div>
                  <p className="truncate text-xs text-[var(--vybe-muted)]">
                    {activeConversation.type === 'DIRECT'
                      ? (() => {
                          const peer = activeConversation.participants.find(
                            (p) => p.id !== user?.id,
                          );
                          if (!peer) return 'Direct Universe';
                          if (peer.isOnline) return `Online · ${peer.moodEmoji} ${peer.mood}`;
                          return peer.lastSeenAt
                            ? `Last seen ${new Date(peer.lastSeenAt).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}`
                            : 'Offline';
                        })()
                      : `${activeConversation.participants.length} participant(s) · ${
                          activeConversation.participants.filter((p) => p.isOnline).length
                        } online`}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                {/* Mood Switcher Popover */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setMoodMenuOpen((o) => !o)}
                    title="Shift your mood"
                    className="vybe-inset inline-flex h-9 items-center gap-1.5 rounded-xl px-2.5 text-xs font-medium transition hover:border-[var(--vybe-accent)]"
                  >
                    <span>{MOOD_DEFINITIONS[user?.mood?.currentMood ?? 'CHILL'].emoji}</span>
                    <span className="hidden lg:inline">
                      {MOOD_DEFINITIONS[user?.mood?.currentMood ?? 'CHILL'].label}
                    </span>
                  </button>
                  {moodMenuOpen && (
                    <div className="vybe-panel-solid absolute right-0 top-11 z-50 w-52 rounded-2xl p-2">
                      {(Object.keys(MOOD_DEFINITIONS) as MoodType[]).map((mKey) => {
                        const m = MOOD_DEFINITIONS[mKey];
                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={async () => {
                              setMoodMenuOpen(false);
                              await saveMood({
                                currentMood: m.id,
                                customEmoji: m.emoji,
                                customNote: m.description,
                              });
                            }}
                            className="flex w-full items-center gap-2 rounded-xl px-3 py-1.5 text-left text-xs transition hover:bg-[var(--vybe-hover)]"
                          >
                            <span>{m.emoji}</span>
                            <span>{m.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                <NotificationBell />

                <div className="vybe-inset hidden items-center gap-0.5 rounded-xl p-1 sm:flex">
                  <button
                    type="button"
                    onClick={() => setAiModalOpen(true)}
                    title="VYBE AI Co-Pilot"
                    aria-label="VYBE AI Co-Pilot"
                    className="rounded-lg p-1.5 text-[var(--vybe-accent)] transition hover:bg-[var(--vybe-hover)]"
                  >
                    <Bot className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPollsOpen((o) => !o)}
                    title="Interactive Polls"
                    aria-label="Interactive Polls"
                    className={`rounded-lg p-1.5 transition ${
                      pollsOpen
                        ? 'bg-[var(--vybe-primary)] text-white'
                        : 'text-[var(--vybe-muted)] hover:bg-[var(--vybe-hover)] hover:text-[var(--vybe-text)]'
                    }`}
                  >
                    <BarChart3 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setRoomSearchOpen((o) => !o)}
                    title="Search messages"
                    aria-label="Search messages"
                    className={`rounded-lg p-1.5 transition ${
                      roomSearchOpen
                        ? 'bg-[var(--vybe-primary)] text-white'
                        : 'text-[var(--vybe-muted)] hover:bg-[var(--vybe-hover)] hover:text-[var(--vybe-text)]'
                    }`}
                  >
                    <Search className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void handleToggleConvPref({ isPinned: !activeConversation.isPinned })
                    }
                    title="Pin conversation"
                    aria-label="Pin conversation"
                    className={`rounded-lg p-1.5 transition ${
                      activeConversation.isPinned
                        ? 'text-[var(--vybe-accent)]'
                        : 'text-[var(--vybe-muted)] hover:bg-[var(--vybe-hover)] hover:text-[var(--vybe-text)]'
                    }`}
                  >
                    <Pin className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void handleToggleConvPref({ isMuted: !activeConversation.isMuted })
                    }
                    title={activeConversation.isMuted ? 'Unmute' : 'Mute'}
                    aria-label={activeConversation.isMuted ? 'Unmute' : 'Mute'}
                    className={`rounded-lg p-1.5 transition ${
                      activeConversation.isMuted
                        ? 'text-amber-400'
                        : 'text-[var(--vybe-muted)] hover:bg-[var(--vybe-hover)] hover:text-[var(--vybe-text)]'
                    }`}
                  >
                    <BellOff className="h-4 w-4" />
                  </button>
                </div>

                {/* Mobile-only quick AI button */}
                <button
                  type="button"
                  onClick={() => setAiModalOpen(true)}
                  title="VYBE AI Co-Pilot"
                  className="vybe-inset inline-flex h-9 w-9 items-center justify-center rounded-xl text-[var(--vybe-accent)] sm:hidden"
                >
                  <Bot className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={() => setInfoOpen((o) => !o)}
                  title="Conversation details"
                  aria-label="Conversation details"
                  className={`inline-flex h-9 w-9 items-center justify-center rounded-xl transition ${
                    infoOpen
                      ? 'bg-[var(--vybe-primary)] text-white'
                      : 'vybe-inset text-[var(--vybe-muted)] hover:text-[var(--vybe-text)]'
                  }`}
                >
                  <Info className="h-4 w-4" />
                </button>
              </div>
            </header>

            {/* Optional Search Bar inside Room */}
            {roomSearchOpen && (
              <div className="relative z-10 flex items-center gap-2 border-b border-[var(--vybe-border)] bg-[var(--vybe-surface-alt)] px-4 py-2">
                <Search className="h-3.5 w-3.5 text-[var(--vybe-muted)]" />
                <input
                  type="search"
                  value={roomSearchQuery}
                  onChange={(e) => setRoomSearchQuery(e.target.value)}
                  placeholder="Search messages in this conversation…"
                  className="flex-1 bg-transparent text-xs outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    setRoomSearchOpen(false);
                    setRoomSearchQuery('');
                  }}
                  className="text-xs text-[var(--vybe-muted)] hover:text-[var(--vybe-text)]"
                >
                  Close
                </button>
              </div>
            )}

            {/* Pinned Message Banner */}
            {pinnedMessages.length > 0 && (
              <div className="relative z-10 flex items-center justify-between border-b border-[var(--vybe-border)] bg-[color-mix(in_srgb,var(--vybe-primary)_10%,transparent)] px-4 py-2 text-xs">
                <div className="flex items-center gap-2 truncate">
                  <Pin className="h-3.5 w-3.5 shrink-0 text-[var(--vybe-accent)]" />
                  <span className="font-semibold">Pinned:</span>
                  <span className="truncate text-[var(--vybe-muted)]">
                    {pinnedMessages[pinnedMessages.length - 1]?.content}
                  </span>
                </div>
                <span className="font-mono text-[10px] text-[var(--vybe-accent)]">
                  {pinnedMessages.length} pinned
                </span>
              </div>
            )}

            <PollsPanel
              open={pollsOpen}
              onClose={() => setPollsOpen(false)}
              conversationId={activeConversation.id}
            />

            {/* Message Feed */}
            <div className="relative z-10 flex-1 space-y-3 overflow-y-auto px-4 py-5 sm:px-6">
              {hasMore && (
                <div className="flex justify-center pb-2">
                  <button
                    type="button"
                    onClick={() => void handleLoadOlder()}
                    disabled={loadingOlder}
                    className="vybe-inset rounded-full px-4 py-1.5 text-xs text-[var(--vybe-muted)] transition hover:text-[var(--vybe-text)]"
                  >
                    {loadingOlder ? 'Loading history…' : 'Load earlier messages'}
                  </button>
                </div>
              )}

              {loadingMessages ? (
                <div className="flex justify-center py-12 font-mono text-xs text-[var(--vybe-muted)]">
                  Syncing timeline…
                </div>
              ) : messages.length === 0 ? (
                <div className="py-16 text-center text-xs text-[var(--vybe-muted)]">
                  <Sparkles className="mx-auto mb-2 h-7 w-7 text-[var(--vybe-accent)]" />
                  Say hello! Your messages are saved to PostgreSQL before broadcasting.
                </div>
              ) : (
                messages.map((msg) => {
                  const isMine = msg.senderId === user?.id;
                  const isSystem = msg.type === 'SYSTEM';

                  if (isSystem) {
                    return (
                      <div key={msg.id} className="flex justify-center py-1">
                        <span className="vybe-inset rounded-full px-3.5 py-1 text-[11px] text-[var(--vybe-muted)]">
                          {msg.content}
                        </span>
                      </div>
                    );
                  }

                  return (
                    <motion.div
                      key={msg.id}
                      {...getMessageMotionProps()}
                      className={`group flex items-end gap-2.5 ${
                        isMine ? 'justify-end' : 'justify-start'
                      }`}
                    >
                      {!isMine && (
                        <Avatar
                          name={msg.sender.profile?.displayName || msg.sender.username}
                          size="sm"
                        />
                      )}

                      <div
                        className={`flex max-w-[82%] flex-col sm:max-w-[66%] ${
                          isMine ? 'items-end' : 'items-start'
                        }`}
                      >
                        {!isMine && (
                          <span className="mb-1 px-1 text-[11px] font-medium text-[var(--vybe-accent)]">
                            {msg.sender.profile?.displayName || msg.sender.username}{' '}
                            {msg.sender.mood?.customEmoji || ''}
                          </span>
                        )}

                        <div className={`relative px-4 py-2.5 text-sm ${bubbleClass(isMine)}`}>
                          {msg.replyTo && (
                            <div className="mb-1.5 rounded-lg border-l-2 border-current/40 bg-black/15 px-2.5 py-1 text-[11px] opacity-85">
                              <span className="font-semibold">
                                {msg.replyTo.sender.profile?.displayName ||
                                  msg.replyTo.sender.username}
                              </span>
                              <p className="truncate">
                                {msg.replyTo.deletedAt
                                  ? 'Message deleted'
                                  : msg.replyTo.content}
                              </p>
                            </div>
                          )}

                          {msg.deletedAt ? (
                            <p className="italic opacity-65">This message was deleted.</p>
                          ) : (
                            <p className="whitespace-pre-wrap break-words leading-relaxed">
                              {msg.content}
                            </p>
                          )}

                          <div className="mt-1 flex items-center justify-end gap-1.5 font-mono text-[10px] opacity-70">
                            {msg.effectTag && <span>✨ {msg.effectTag}</span>}
                            {msg.isPinned && <span>📌</span>}
                            {msg.isEdited && !msg.deletedAt && <span>(edited)</span>}
                            <span>
                              {new Date(msg.createdAt).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                            {isMine && !msg.deletedAt && (
                              <>
                                {msg.optimisticStatus === 'sending' ? (
                                  <span>…</span>
                                ) : msg.optimisticStatus === 'failed' ? (
                                  <button
                                    type="button"
                                    onClick={() => void handleRetryOptimistic(msg)}
                                    className="inline-flex items-center gap-0.5 text-rose-200 underline"
                                  >
                                    <RefreshCw className="h-2.5 w-2.5" /> Retry
                                  </button>
                                ) : msg.readReceipts.length > 0 ? (
                                  <CheckCheck className="h-3 w-3 text-cyan-200" />
                                ) : (
                                  <Check className="h-3 w-3" />
                                )}
                              </>
                            )}
                          </div>
                        </div>

                        {msg.reactions.length > 0 && !msg.deletedAt && (
                          <div className="mt-1.5 flex flex-wrap gap-1">
                            {Object.entries(
                              msg.reactions.reduce<Record<string, { count: number; mine: boolean }>>(
                                (acc, r) => {
                                  if (!acc[r.emoji]) acc[r.emoji] = { count: 0, mine: false };
                                  acc[r.emoji]!.count += 1;
                                  if (r.userId === user?.id) acc[r.emoji]!.mine = true;
                                  return acc;
                                },
                                {},
                              ),
                            ).map(([emoji, info]) => (
                              <button
                                key={emoji}
                                type="button"
                                onClick={() => void handleToggleReaction(msg.id, emoji)}
                                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] transition hover:scale-105 ${
                                  info.mine
                                    ? 'border-[var(--vybe-accent)] bg-[color-mix(in_srgb,var(--vybe-primary)_22%,transparent)] text-[var(--vybe-text)]'
                                    : 'border-[var(--vybe-border)] bg-[var(--vybe-surface-alt)] text-[var(--vybe-muted)]'
                                }`}
                              >
                                <span>{emoji}</span>
                                <span className="font-mono text-[10px]">{info.count}</span>
                              </button>
                            ))}
                          </div>
                        )}

                        {!msg.deletedAt && !msg.optimisticStatus && (
                          <div className="mt-1 flex flex-wrap items-center gap-1 opacity-0 transition group-hover:opacity-100 focus-within:opacity-100">
                            {REACTION_EMOJIS.map((em) => (
                              <button
                                key={em}
                                type="button"
                                onClick={() => void handleToggleReaction(msg.id, em)}
                                title={`React ${em}`}
                                className="rounded-lg px-1 py-0.5 text-xs transition hover:scale-125 hover:bg-[var(--vybe-hover)]"
                              >
                                {em}
                              </button>
                            ))}
                            <span className="mx-0.5 h-3 w-px bg-[var(--vybe-border)]" />
                            <button
                              type="button"
                              onClick={() => setReplyTo(msg)}
                              title="Reply"
                              className="rounded-lg p-1 text-[var(--vybe-muted)] hover:bg-[var(--vybe-hover)] hover:text-[var(--vybe-text)]"
                            >
                              <Reply className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void handlePinMsg(msg.id)}
                              title="Pin / Unpin"
                              className="rounded-lg p-1 text-[var(--vybe-muted)] hover:bg-[var(--vybe-hover)] hover:text-[var(--vybe-text)]"
                            >
                              <Pin className="h-3 w-3" />
                            </button>
                            {isMine && (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingMsg(msg);
                                  setDraft(msg.content || '');
                                }}
                                title="Edit"
                                className="rounded-lg p-1 text-[var(--vybe-muted)] hover:bg-[var(--vybe-hover)] hover:text-[var(--vybe-text)]"
                              >
                                <Edit3 className="h-3 w-3" />
                              </button>
                            )}
                            {(isMine ||
                              ['OWNER', 'ADMIN', 'MODERATOR'].includes(
                                activeConversation.myRole,
                              )) && (
                              <button
                                type="button"
                                onClick={() => void handleDeleteMsg(msg.id)}
                                title="Delete"
                                className="rounded-lg p-1 text-[var(--vybe-muted)] hover:bg-[var(--vybe-danger-bg)] hover:text-[var(--vybe-danger-text)]"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </motion.div>
                  );
                })
              )}
              <div ref={bottomRef} />
            </div>

            {/* Live Typing Indicator Bar */}
            {Object.keys(typingUsers).length > 0 && (
              <div className="relative z-10 flex items-center gap-2 px-6 pb-1.5 text-xs text-[var(--vybe-accent)]">
                <span className="inline-flex gap-1">
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[var(--vybe-accent)]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[var(--vybe-accent)] [animation-delay:150ms]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[var(--vybe-accent)] [animation-delay:300ms]" />
                </span>
                <span>
                  {Object.values(typingUsers)
                    .map((t) => t.name)
                    .join(', ')}{' '}
                  {Object.keys(typingUsers).length === 1 ? 'is' : 'are'} typing…
                </span>
              </div>
            )}

            {/* Tactile Composer */}
            <form
              onSubmit={handleSubmitMessage}
              className="relative z-10 border-t border-[var(--vybe-border)] bg-[var(--vybe-bg)]/85 px-4 py-3 backdrop-blur-xl sm:px-6"
            >
              {(replyTo || editingMsg) && (
                <div className="vybe-inset mb-2 flex items-center justify-between rounded-xl px-3 py-1.5 text-xs">
                  <div className="truncate">
                    <span className="font-semibold text-[var(--vybe-accent)]">
                      {editingMsg
                        ? 'Editing message: '
                        : `Replying to ${
                            replyTo?.sender.profile?.displayName || replyTo?.sender.username
                          }: `}
                    </span>
                    <span className="text-[var(--vybe-muted)]">
                      {editingMsg ? editingMsg.content : replyTo?.content}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setReplyTo(null);
                      setEditingMsg(null);
                      setDraft('');
                    }}
                    className="ml-2 text-[var(--vybe-muted)] hover:text-[var(--vybe-text)]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              {emojiTrayOpen && (
                <div className="vybe-inset mb-2 flex flex-wrap items-center gap-1.5 rounded-xl p-2">
                  {QUICK_EMOJIS.map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => setDraft((d) => `${d}${em}`)}
                      className="rounded-lg px-2 py-1 text-base transition hover:bg-[var(--vybe-hover)]"
                    >
                      {em}
                    </button>
                  ))}
                  <div className="ml-auto flex items-center gap-1 text-[11px]">
                    <span className="text-[var(--vybe-muted)]">Effect:</span>
                    {(['hearts', 'confetti', 'sparkle'] as const).map((eff) => (
                      <button
                        key={eff}
                        type="button"
                        onClick={() => setEffectTag((prev) => (prev === eff ? undefined : eff))}
                        className={`rounded-lg px-2 py-0.5 capitalize ${
                          effectTag === eff
                            ? 'bg-[var(--vybe-primary)] text-white'
                            : 'bg-[var(--vybe-hover)] text-[var(--vybe-muted)]'
                        }`}
                      >
                        {eff}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEmojiTrayOpen((o) => !o)}
                  title="Emojis & Living Effects"
                  aria-label="Emojis and Living Effects"
                  className={`rounded-xl p-2.5 transition ${
                    emojiTrayOpen || effectTag
                      ? 'bg-[color-mix(in_srgb,var(--vybe-primary)_26%,transparent)] text-[var(--vybe-accent)]'
                      : 'vybe-inset text-[var(--vybe-muted)] hover:text-[var(--vybe-text)]'
                  }`}
                >
                  <Smile className="h-4 w-4" />
                </button>

                <input
                  type="text"
                  value={draft}
                  onChange={(e) => handleDraftChange(e.target.value)}
                  placeholder={`Message ${activeConversation.name}…`}
                  className="vybe-input flex-1 rounded-2xl px-4 py-2.5 text-sm"
                />

                <button
                  type="submit"
                  disabled={!draft.trim()}
                  aria-label="Send message"
                  className="vybe-btn-primary inline-flex items-center gap-1.5 rounded-2xl px-4 py-2.5 text-sm disabled:opacity-45"
                >
                  <Send className="h-4 w-4" />
                  <span className="hidden sm:inline">{editingMsg ? 'Save' : 'Send'}</span>
                </button>
              </div>
            </form>
          </>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
            <div
              className="mb-5 flex h-16 w-16 items-center justify-center rounded-3xl text-white shadow-vybe-glow"
              style={{
                background: 'linear-gradient(135deg, var(--vybe-primary), var(--vybe-accent))',
              }}
            >
              <Sparkles className="h-8 w-8" />
            </div>
            <h2 className="font-editorial text-2xl font-bold tracking-tight">
              Select a Universe to Enter
            </h2>
            <p className="mt-2 max-w-md text-sm text-[var(--vybe-muted)]">
              Pick an existing conversation on the left, connect with friends by username, or launch
              a new custom room.
            </p>
            <div className="mt-6 flex gap-3">
              <button
                type="button"
                onClick={() => setSocialOpen(true)}
                className="vybe-inset rounded-2xl px-5 py-2.5 text-sm font-medium transition hover:border-[var(--vybe-accent)]"
              >
                Open Friends
              </button>
              <button
                type="button"
                onClick={() => setRoomModalOpen(true)}
                className="vybe-btn-primary rounded-2xl px-5 py-2.5 text-sm"
              >
                Create Room
              </button>
            </div>
          </div>
        )}
      </main>

      {/* RIGHT PANEL: DESKTOP INLINE */}
      {infoOpen && activeConversation && (
        <aside className="vybe-panel-solid hidden w-80 shrink-0 flex-col border-l border-[var(--vybe-border)] p-5 xl:flex">
          {renderSpaceDetailsBody()}
        </aside>
      )}

      {/* RIGHT PANEL: MOBILE/TABLET OVERLAY DRAWER */}
      <AnimatePresence>
        {infoOpen && activeConversation && (
          <div className="fixed inset-0 z-50 flex justify-end xl:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setInfoOpen(false)}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.aside
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 30, stiffness: 320 }}
              className="vybe-panel-solid relative z-10 flex h-full w-full max-w-xs flex-col border-l border-[var(--vybe-border)] p-5"
            >
              {renderSpaceDetailsBody()}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Drawers, Modals & Living Effects */}
      <LivingEffectsOverlay events={effectEvents} />
      {activeConversation && (
        <AiAssistantModal
          open={aiModalOpen}
          onClose={() => setAiModalOpen(false)}
          conversationId={activeConversation.id}
          currentDraft={draft}
          onInsertText={(text) => setDraft(text)}
        />
      )}
      <SocialDrawer
        open={socialOpen}
        onClose={() => setSocialOpen(false)}
        onStartDirectChat={(id) => selectConversation(id)}
      />
      <RoomModal
        open={roomModalOpen}
        onClose={() => setRoomModalOpen(false)}
        onRoomEntered={(id) => selectConversation(id)}
      />
    </div>
  );
}
