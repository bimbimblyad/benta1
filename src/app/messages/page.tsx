'use client';

import React, { useEffect, useLayoutEffect, useState, useRef, useCallback, Suspense } from 'react';
import { createPortal } from 'react-dom';
import { useSession } from 'next-auth/react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { formatPHP } from '@/lib/utils';
import { maskProfanity } from '@/lib/profanity';
import {
  MessageSquare,
  Send,
  Search,
  User,
  ShieldCheck,
  Clock,
  Check,
  CheckCheck,
  Image as ImageIcon,
  Paperclip,
  MoreVertical,
  Flag,
  X,
  Loader2,
  Smile,
  Mic,
  ArrowLeft,
  Trash2,
  CheckCircle2,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { REPORT_REASONS } from '@/lib/reportReasons';
import { SafeAvatarImage } from '@/components/profile/SafeProfileImage';
import { REALTIME_MODE } from '@/lib/realtimeMode';

interface Conversation {
  id: string;
  type: string;
  otherUser: {
    id: string;
    fullName: string;
    avatarUrl: string | null;
    trustScore: number;
    courseOrDept: string;
  };
  lastMessage: {
    id: string;
    body: string;
    type: string;
    senderId: string;
    createdAt: string;
  } | null;
  unreadCount: number;
  updatedAt: string;
  order: { id: string; orderNumber: string; status: string } | null;
  draft?: boolean;
  participantId?: string;
  listingId?: string | null;
  orderId?: string | null;
}

interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  type: string;
  body: string;
  listingId: string | null;
  orderId: string | null;
  replyToId: string | null;
  isRead: boolean;
  createdAt: string;
  sender: { id: string; fullName: string; avatarUrl: string | null };
}

interface PendingAttachment {
  key: string;
  file: File;
  previewUrl: string;
  type: 'IMAGE' | 'VIDEO';
}

const MESSAGE_TYPES = ['TEXT', 'IMAGE', 'OFFER_CARD', 'ORDER_CARD', 'SYSTEM'] as const;

const EMOJIS = [
  '😀', '😄', '😁', '😊', '😍', '🥰', '😘', '😎', '🤔', '😅', '😂', '🤣',
  '😭', '😢', '😡', '😱', '🤗', '👍', '👎', '👏', '🙌', '🤝', '🙏', '💪',
  '❤️', '💚', '💙', '✨', '🎉', '🔥', '💡', '✅', '👀', '📚', '🎓', '🛍️',
  '🚌', '🍽️', '☕', '⏰', '📍', '💬', '📎', '🖼️', '😴', '🤖',
];

function MessagesPageContent() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialConversationId = searchParams.get('conversationId');
  const initialUserId = searchParams.get('userId');

  const [conversations, setConversations] = useState<Conversation[]>([]);
  // An unsaved chat is kept separate so it never appears in the conversation list.
  const [draftConversation, setDraftConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [selectedConversationId, setSelectedConversationId] = useState<string | null>(initialConversationId);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [pageError, setPageError] = useState<string | null>(null);
  const [cursor, setCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(true);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showChatMenu, setShowChatMenu] = useState(false);
  const [showJumpButton, setShowJumpButton] = useState(false);
  const [typingIn, setTypingIn] = useState<Record<string, boolean>>({});
  const [conversationSearch, setConversationSearch] = useState('');
  const [zoomedImage, setZoomedImage] = useState<string | null>(null);
  const [showReportDialog, setShowReportDialog] = useState(false);
  const [reportReason, setReportReason] = useState<string>(REPORT_REASONS[0].value);
  const [reportDescription, setReportDescription] = useState('');
  const [reportSubmitting, setReportSubmitting] = useState(false);
  const [reportMessage, setReportMessage] = useState('');
  const [reportSubmitted, setReportSubmitted] = useState(false);
  const [reportTarget, setReportTarget] = useState<{ type: 'USER' | 'MESSAGE'; id: string } | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const emojiPickerRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const startConversationRef = useRef(false);
  const lastHandledUserIdRef = useRef<string | null>(null);
  const selectedConversationIdRef = useRef<string | null>(initialConversationId);
  const conversationsRef = useRef<Conversation[]>([]);

  // Auto-scroll bookkeeping
  const isAtBottomRef = useRef(true);
  const shouldScrollRef = useRef(true);
  const pendingScrollHeightRef = useRef<number | null>(null);
  const loadingOlderRef = useRef(false);

  // Typing bookkeeping
  const typingStartSentRef = useRef(0);
  const typingStopTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const typingTimeoutsRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  const userId = (session?.user as any)?.id;
  const isLoggedIn = status === 'authenticated';

  // On phones the chat fills the space between the banner/navbar and the
  // bottom of the viewport. Give the body a definite height so `h-full` works.
  useEffect(() => {
    document.body.classList.add('messages-page');
    return () => document.body.classList.remove('messages-page');
  }, []);

  const sendTyping = useCallback((conversationId: string, isTyping: boolean) => {
    fetch(`/api/conversations/${conversationId}/typing`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isTyping }),
      keepalive: true,
    }).catch(() => {
      /* typing is best-effort */
    });
  }, []);

  // SSE connection
  const eventSourceRef = useRef<EventSource | null>(null);

  // Load conversations
  const loadConversations = useCallback(async () => {
    try {
      const res = await fetch('/api/conversations');
      if (res.ok) {
        const data = await res.json();
        const list: Conversation[] = data.conversations || [];
        setConversations(list);
        return list;
      }
    } catch (e) {
      console.error('Failed to load conversations:', e);
    } finally {
      setLoading(false);
    }
    return [];
  }, []);

  // Load messages for selected conversation
  const loadMessages = useCallback(async (conversationId: string, isLoadMore = false) => {
    if (!conversationId) return;
    if (isLoadMore) {
      pendingScrollHeightRef.current = messagesContainerRef.current?.scrollHeight ?? null;
    }
    try {
      const url = isLoadMore && cursor ? `/api/conversations/${conversationId}/messages?cursor=${cursor}` : `/api/conversations/${conversationId}/messages`;
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        if (isLoadMore) {
          setMessages(prev => [...data.messages, ...prev]);
        } else {
          setMessages(data.messages || []);
        }
        setCursor(data.nextCursor);
        setHasMore(!!data.nextCursor);
      }
    } catch (e) {
      console.error('Failed to load messages:', e);
    }
  }, [cursor]);

  // Initialize SSE connection (local single-process deployments only).
  useEffect(() => {
    if (!isLoggedIn || !userId || REALTIME_MODE === 'poll') return;

    const eventSource = new EventSource('/api/sse');
    eventSourceRef.current = eventSource;

    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        handleSSEEvent(data);
      } catch (e) {
        console.error('SSE parse error:', e);
      }
    };

    eventSource.onerror = () => {
      console.log('SSE connection error, reconnecting...');
    };

    return () => {
      eventSource.close();
      if (typingStopTimerRef.current) clearTimeout(typingStopTimerRef.current);
      Object.values(typingTimeoutsRef.current).forEach((timer) => clearTimeout(timer));
    };
  }, [isLoggedIn, userId]);

  // Serverless-safe realtime: poll the existing list/messages endpoints.
  useEffect(() => {
    if (!isLoggedIn || REALTIME_MODE !== 'poll') return;

    const poll = async () => {
      if (document.hidden) return;
      await loadConversations();
      const openId = selectedConversationIdRef.current;
      if (!openId || openId.startsWith('draft-')) return;
      try {
        const res = await fetch(`/api/conversations/${openId}/messages`);
        if (!res.ok) return;
        const data = await res.json();
        const incoming: Message[] = data.messages || [];
        setMessages(prev => {
          const byId = new Map(prev.map(m => [m.id, m]));
          for (const m of incoming) byId.set(m.id, m);
          return Array.from(byId.values()).sort((a, b) =>
            a.createdAt.localeCompare(b.createdAt)
          );
        });
      } catch {
        /* retry on next tick */
      }
    };

    const timer = setInterval(poll, 5_000);
    return () => clearInterval(timer);
  }, [isLoggedIn, loadConversations]);

  const handleSSEEvent = (data: any) => {
    switch (data.type) {
      case 'connected': {
        // Catch up on anything sent while the stream was down (or before the
        // page finished hydrating) so no refresh is needed.
        void loadConversations();
        const openId = selectedConversationIdRef.current;
        if (openId && !openId.startsWith('draft-')) void loadMessages(openId);
        break;
      }
      case 'new_message': {
        const incoming = data.data.message;
        const isOwnMessage = incoming.senderId === userId;
        const isOpenConversation = data.data.conversationId === selectedConversationIdRef.current;

        // Own messages are already appended from the POST response (and the
        // ref keeps this handler from capturing a stale open-conversation id).
        if (isOpenConversation && !isOwnMessage) {
          if (isAtBottomRef.current) shouldScrollRef.current = true;
          setMessages(prev =>
            prev.some(m => m.id === incoming.id) ? prev : [...prev, incoming]
          );
        }
        // If the conversation was hidden/deleted locally, a new message revives
        // it on the server — refresh the list so it shows up without reloading.
        if (!conversationsRef.current.some(c => c.id === data.data.conversationId)) {
          void loadConversations();
        }
        // Update conversation list
        setConversations(prev => prev.map(c =>
          c.id === data.data.conversationId
            ? {
                ...c,
                lastMessage: incoming,
                unreadCount: isOwnMessage || isOpenConversation ? c.unreadCount : c.unreadCount + 1,
                updatedAt: new Date().toISOString(),
              }
            : c
        ).sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()));
        break;
      }
      case 'conversation_update':
        setConversations(prev => prev.map(c =>
          c.id === data.data.conversationId ? { ...c, ...data.data } : c
        ));
        break;
      case 'typing': {
        const { conversationId, userId: typingUserId, isTyping } = data.data;
        if (typingUserId === userId) break;
        setTypingIn(prev => ({ ...prev, [conversationId]: !!isTyping }));
        if (isTyping) {
          if (typingTimeoutsRef.current[conversationId]) {
            clearTimeout(typingTimeoutsRef.current[conversationId]);
          }
          // Auto-expire in case the "stopped typing" event is lost.
          typingTimeoutsRef.current[conversationId] = setTimeout(() => {
            setTypingIn(prev => ({ ...prev, [conversationId]: false }));
          }, 4000);
        }
        shouldScrollRef.current = true;
        break;
      }
      case 'message_unsent':
        setMessages(prev => prev.filter(m => m.id !== data.data.messageId));
        setConversations(prev => prev.map(c =>
          c.id === data.data.conversationId && c.lastMessage?.id === data.data.messageId
            ? { ...c, lastMessage: null }
            : c
        ));
        break;
      case 'profile_updated': {
        // Refresh conversation avatars/names and the open thread's sender info.
        void loadConversations();
        const openId = selectedConversationIdRef.current;
        if (openId && !openId.startsWith('draft-')) void loadMessages(openId);
        break;
      }
      case 'notification':
        // Could trigger toast notification
        break;
    }
  };

  // Select conversation
  const selectConversation = (conversation: Conversation) => {
    const previousId = selectedConversationIdRef.current;
    if (previousId && previousId !== conversation.id && !previousId.startsWith('draft-')) {
      sendTyping(previousId, false);
    }
    // Switching away from an unsaved chat discards it.
    setDraftConversation(null);
    if (typingStopTimerRef.current) clearTimeout(typingStopTimerRef.current);
    typingStartSentRef.current = 0;

    shouldScrollRef.current = true;
    isAtBottomRef.current = true;
    setSelectedConversationId(conversation.id);
    setMessages([]);
    setCursor(null);
    setHasMore(true);
    setShowChatMenu(false);
    setShowEmojiPicker(false);
    loadMessages(conversation.id);

    // Mark as read
    fetch(`/api/conversations/${conversation.id}`, { method: 'GET' });

    // Update local unread count
    setConversations(prev => prev.map(c =>
      c.id === conversation.id ? { ...c, unreadCount: 0 } : c
    ));
  };

  // Send message
  const sendMessage = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!selectedConversationId || (!newMessage.trim() && pendingAttachments.length === 0)) return;

    setSending(true);
    if (typingStopTimerRef.current) clearTimeout(typingStopTimerRef.current);
    typingStartSentRef.current = 0;
    if (!selectedConversationId.startsWith('draft-')) {
      sendTyping(selectedConversationId, false);
    }

    const attachments = pendingAttachments;
    const caption = newMessage.trim();
    let activeConversationId = selectedConversationId;
    let remainingAttachments = attachments;
    let captionAlreadySent = false;

    try {
      const sentMessages: Message[] = [];

      // A draft only lives in local state. The first message is what finally
      // persists it, so create the conversation together with that message.
      if (activeConversationId.startsWith('draft-')) {
        const draft = draftConversation?.id === activeConversationId ? draftConversation : null;
        if (!draft) throw new Error('Conversation no longer available');

        const firstMedia = attachments[0];
        const payload = new FormData();
        payload.append('participantId', draft.otherUser.id);
        if (draft.listingId) payload.append('listingId', draft.listingId);
        if (draft.orderId) payload.append('orderId', draft.orderId);

        if (caption) {
          payload.append('body', caption);
          payload.append('type', 'TEXT');
          captionAlreadySent = true;
        } else if (firstMedia) {
          payload.append('body', '');
          payload.append('type', firstMedia.type);
          payload.append('image', firstMedia.file);
          remainingAttachments = attachments.slice(1);
        } else {
          return;
        }

        const res = await fetch('/api/conversations', { method: 'POST', body: payload });
        if (!res.ok) {
          const err = await res.json().catch(() => ({} as { error?: string }));
          throw new Error(err.error || 'Failed to start conversation');
        }
        const data = await res.json();
        const realConversation = data.conversation as { id: string };
        activeConversationId = realConversation.id;
        setDraftConversation(null);
        setSelectedConversationId(realConversation.id);
        selectedConversationIdRef.current = realConversation.id;
        router.replace(`/messages?conversationId=${realConversation.id}`);
        // Reload both the formatted list and the thread from the server so
        // the first message is shown exactly once.
        void loadConversations();
        void loadMessages(realConversation.id);
      }

      const url = `/api/conversations/${activeConversationId}/messages`;

      // Send the caption as its own text message so it stays visible in the
      // thread alongside the media (media message bodies hold the file URL).
      // When the draft was finalized with the caption, it is already included.
      if (caption && !captionAlreadySent) {
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ body: caption, type: 'TEXT' }),
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({} as { error?: string }));
          throw new Error(err.error || 'Failed to send message');
        }
        sentMessages.push((await res.json()).message);
      }

      // Each remaining file is uploaded separately. The API stores it, persists
      // a message and broadcasts it over SSE so other members see it live.
      for (const attachment of remainingAttachments) {
        const formData = new FormData();
        formData.append('body', '');
        formData.append('type', attachment.type);
        formData.append('image', attachment.file);
        const res = await fetch(url, { method: 'POST', body: formData });
        if (!res.ok) {
          const err = await res.json().catch(() => ({} as { error?: string }));
          throw new Error(err.error || 'Failed to upload attachment');
        }
        sentMessages.push((await res.json()).message);
      }

      if (sentMessages.length) {
        setMessages(prev => [...prev, ...sentMessages]);
      }
      setNewMessage('');
      setPendingAttachments([]);
      attachments.forEach((a) => URL.revokeObjectURL(a.previewUrl));
      if (fileInputRef.current) fileInputRef.current.value = '';
      shouldScrollRef.current = true;
      isAtBottomRef.current = true;
    } catch (error) {
      console.error('Send message error:', error);
      alert(error instanceof Error ? error.message : 'Failed to send message');
    } finally {
      setSending(false);
    }
  };

  // Scroll the message pane (not the whole page) after messages change.
  // Loading older messages restores the previous viewport position; new
  // messages only auto-scroll when the user was already near the bottom.
  useLayoutEffect(() => {
    const el = messagesContainerRef.current;
    if (!el) return;
    if (pendingScrollHeightRef.current !== null) {
      el.scrollTop = el.scrollHeight - pendingScrollHeightRef.current;
      pendingScrollHeightRef.current = null;
      return;
    }
    if (shouldScrollRef.current) {
      el.scrollTop = el.scrollHeight;
      shouldScrollRef.current = false;
      isAtBottomRef.current = true;
    }

    // Some browsers only emit scroll for user/interactive scrolling, so also
    // refresh the "jump to latest" affordance here whenever the viewport
    // position is not at the bottom.
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    setShowJumpButton(distanceFromBottom > 120 && messages.length > 0);
  }, [messages, typingIn]);

  useEffect(() => {
    selectedConversationIdRef.current = selectedConversationId;
  }, [selectedConversationId]);

  useEffect(() => {
    conversationsRef.current = conversations;
  }, [conversations]);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      const list = await loadConversations();
      if (cancelled || !initialUserId) return;
      // Handle every distinct "message this person" target, even if the
      // messages page was already mounted for a different user.
      if (lastHandledUserIdRef.current === initialUserId) return;
      lastHandledUserIdRef.current = initialUserId;
      startConversationRef.current = false;

      // "Message this person" links arrive as /messages?userId=<id>.
      const existing = list.find((c) => c.otherUser?.id === initialUserId);
      if (existing) {
        setSelectedConversationId(existing.id);
        router.replace(`/messages?conversationId=${existing.id}`);
        return;
      }

      try {
        const res = await fetch('/api/conversations', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ participantId: initialUserId }),
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}) as { error?: string });
          setPageError(err.error || 'Could not open this conversation.');
          return;
        }
        setPageError(null);

        const data = await res.json();
        const conversation: Conversation = data.conversation;
        if (conversation?.id) {
          // Unsaved draft — shown only as the open chat, never in the list.
          // Keep ?userId= in the URL so a reload recreates it.
          setDraftConversation(conversation);
          setSelectedConversationId(conversation.id);
          setMessages([]);
        }
      } catch (e) {
        console.error('Failed to start conversation:', e);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [loadConversations, initialUserId, router]);

  useEffect(() => {
    if (selectedConversationId && !selectedConversationId.startsWith('draft-')) {
      shouldScrollRef.current = true;
      loadMessages(selectedConversationId);
    } else if (selectedConversationId?.startsWith('draft-')) {
      setMessages([]);
    }
  }, [selectedConversationId, loadMessages]);

  // Load more messages on scroll
  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const target = e.currentTarget;
    const distanceFromBottom = target.scrollHeight - target.scrollTop - target.clientHeight;
    const nearBottom = distanceFromBottom < 120;
    isAtBottomRef.current = nearBottom;
    setShowJumpButton(!nearBottom && messages.length > 0);

    if (target.scrollTop < 48 && hasMore && selectedConversationId && !loadingOlderRef.current) {
      loadingOlderRef.current = true;
      void loadMessages(selectedConversationId, true).finally(() => {
        loadingOlderRef.current = false;
      });
    }
  };

  // Attachments (image or video) waiting in the composer
  const [pendingAttachments, setPendingAttachments] = useState<PendingAttachment[]>([]);
  const pendingAttachmentsRef = useRef<PendingAttachment[]>([]);
  useEffect(() => { pendingAttachmentsRef.current = pendingAttachments; }, [pendingAttachments]);
  // Revoke any object URLs still pending if the page unmounts.
  useEffect(() => () => {
    pendingAttachmentsRef.current.forEach((a) => URL.revokeObjectURL(a.previewUrl));
  }, []);

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;

    const accepted: PendingAttachment[] = [];
    for (const file of files) {
      const isVideo = file.type.startsWith('video/');
      const isImage = file.type.startsWith('image/');
      if (!isVideo && !isImage) {
        alert(`${file.name}: only images or videos are allowed`);
        continue;
      }
      if (isVideo && file.size > 25 * 1024 * 1024) {
        alert(`${file.name}: video must be less than 25MB`);
        continue;
      }
      if (isImage && file.size > 5 * 1024 * 1024) {
        alert(`${file.name}: image must be less than 5MB`);
        continue;
      }
      accepted.push({
        key: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        file,
        previewUrl: URL.createObjectURL(file),
        type: isVideo ? 'VIDEO' : 'IMAGE',
      });
    }

    if (accepted.length) {
      setPendingAttachments((prev) => [...prev, ...accepted]);
    }
    // Reset so the same file can be selected again after being removed.
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const removePendingAttachment = (key: string) => {
    setPendingAttachments((prev) => {
      const target = prev.find((a) => a.key === key);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((a) => a.key !== key);
    });
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleComposerChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const value = e.target.value;
    setNewMessage(value);
    if (!selectedConversationId || selectedConversationId.startsWith('draft-')) return;

    if (!value.trim()) {
      if (typingStopTimerRef.current) clearTimeout(typingStopTimerRef.current);
      if (typingStartSentRef.current) {
        sendTyping(selectedConversationId, false);
        typingStartSentRef.current = 0;
      }
      return;
    }

    const now = Date.now();
    // Throttle "started typing" events and debounce the "stopped" event.
    if (!typingStartSentRef.current || now - typingStartSentRef.current > 2000) {
      typingStartSentRef.current = now;
      sendTyping(selectedConversationId, true);
    }
    if (typingStopTimerRef.current) clearTimeout(typingStopTimerRef.current);
    typingStopTimerRef.current = setTimeout(() => {
      sendTyping(selectedConversationId, false);
      typingStartSentRef.current = 0;
    }, 1500);
  };

  const addEmoji = (emoji: string) => {
    setNewMessage(prev => prev + emoji);
    setShowEmojiPicker(false);
    composerRef.current?.focus();
    if (selectedConversationId && !selectedConversationId.startsWith('draft-') && typingStartSentRef.current) {
      // A picked emoji counts as typing activity.
      if (typingStopTimerRef.current) clearTimeout(typingStopTimerRef.current);
      typingStopTimerRef.current = setTimeout(() => {
        sendTyping(selectedConversationId, false);
        typingStartSentRef.current = 0;
      }, 1500);
    }
  };

  useEffect(() => {
    if (!showEmojiPicker) return;
    const closeOnOutsideClick = (event: MouseEvent) => {
      if (emojiPickerRef.current && !emojiPickerRef.current.contains(event.target as Node)) {
        setShowEmojiPicker(false);
      }
    };
    document.addEventListener('mousedown', closeOnOutsideClick);
    return () => document.removeEventListener('mousedown', closeOnOutsideClick);
  }, [showEmojiPicker]);

  const unsendMessage = async (messageId: string) => {
    if (!selectedConversationId) return;
    try {
      const res = await fetch(`/api/conversations/${selectedConversationId}/messages/${messageId}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}) as { error?: string });
        alert(err.error || 'Failed to unsend message');
        return;
      }
      setMessages(prev => prev.filter(m => m.id !== messageId));
    } catch (e) {
      console.error('Unsend error:', e);
    }
  };

  const deleteConversation = async (skipConfirm = false) => {
    if (!selectedConversationId) return;
    // A draft was never saved — just drop it locally.
    if (selectedConversationId.startsWith('draft-')) {
      setDraftConversation(null);
      setSelectedConversationId(null);
      setMessages([]);
      setShowChatMenu(false);
      router.replace('/messages');
      return;
    }
    if (
      !skipConfirm &&
      !window.confirm('Delete this conversation? It will only be removed from your list — the other person keeps their copy unless they delete it too.')
    ) return;
    try {
      const res = await fetch(`/api/conversations/${selectedConversationId}`, { method: 'DELETE' });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}) as { error?: string });
        alert(err.error || 'Failed to delete conversation');
        return;
      }
      sendTyping(selectedConversationId, false);
      setConversations(prev => prev.filter(c => c.id !== selectedConversationId));
      setSelectedConversationId(null);
      setMessages([]);
      setShowChatMenu(false);
      router.replace('/messages');
    } catch (e) {
      console.error('Delete conversation error:', e);
    }
  };

  const openReportDialog = () => {
    if (!selectedConversation?.otherUser?.id) return;
    setShowChatMenu(false);
    setReportTarget({ type: 'USER', id: selectedConversation.otherUser.id });
    setReportReason(REPORT_REASONS[0].value);
    setReportDescription('');
    setReportMessage('');
    setReportSubmitted(false);
    setShowReportDialog(true);
  };

  const openMessageReport = (messageId: string) => {
    setShowChatMenu(false);
    setReportTarget({ type: 'MESSAGE', id: messageId });
    setReportReason(REPORT_REASONS[0].value);
    setReportDescription('');
    setReportMessage('');
    setReportSubmitted(false);
    setShowReportDialog(true);
  };

  const submitReport = async () => {
    if (!reportTarget) return;
    if (reportDescription.trim().length < 10) {
      setReportMessage('Please describe the problem in at least 10 characters.');
      return;
    }

    setReportSubmitting(true);
    setReportMessage('');
    try {
      const res = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetType: reportTarget.type,
          targetId: reportTarget.id,
          reason: reportReason,
          description: reportDescription.trim(),
          evidence: {
            conversationId: selectedConversationId,
            conversationWith: selectedConversation?.otherUser?.fullName || 'Unknown',
            source: 'MESSAGES',
            ...(reportTarget.type === 'MESSAGE' ? { messageId: reportTarget.id } : {}),
          },
        }),
      });
      const data = await res.json().catch(() => ({}) as { error?: string });
      if (!res.ok) {
        setReportMessage(data.error || 'Failed to submit report.');
        return;
      }
      setReportMessage('Report submitted. Our admins will review it.');
      setReportDescription('');
      setReportSubmitted(true);
    } catch {
      setReportMessage('Network error. Please try again.');
    } finally {
      setReportSubmitting(false);
    }
  };

  // Format time
  const formatTime = (dateStr: string) => {
    const date = new Date(dateStr);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    if (diff < 60000) return 'Just now';
    if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
    return date.toLocaleDateString('en-PH', { month: 'short', day: 'numeric' });
  };

  // Render message content
  const renderMessageContent = (message: Message) => {
    switch (message.type) {
      case 'IMAGE':
        return (
          <img
            src={message.body}
            alt="Shared image"
            className="max-w-xs rounded-lg cursor-zoom-in"
            onClick={() => setZoomedImage(message.body)}
          />
        );
      case 'VIDEO':
        return (
          <video
            src={message.body}
            controls
            playsInline
            className="max-w-xs rounded-lg bg-black/5"
          />
        );
      case 'OFFER_CARD':
        try {
          const offer = JSON.parse(message.body);
          return (
            <div className="p-3 rounded-xl bg-[#f0fdf4] dark:bg-[#1b3023] border border-[#bbf7d0] dark:border-[#26432f]">
              <p className="font-semibold text-sm text-[#0c1f13] dark:text-[#e8f3ec]">Offer: {formatPHP(offer.price)}</p>
              <p className="text-xs text-[#4b7a5e] dark:text-[#9dbfae] mt-1">{offer.note}</p>
            </div>
          );
        } catch {
          return <span className="text-xs text-[#4b7a5e] dark:text-[#9dbfae]">Offer card</span>;
        }
      case 'ORDER_CARD':
        try {
          const order = JSON.parse(message.body);
          return (
            <div className="p-3 rounded-xl bg-blue-50 border border-blue-200">
              <p className="font-semibold text-sm text-blue-800">Order {order.orderNumber}</p>
              <p className="text-xs text-blue-700 mt-1">{order.title}</p>
            </div>
          );
        } catch {
          return <span className="text-xs text-[#4b7a5e] dark:text-[#9dbfae]">Order card</span>;
        }
      case 'SYSTEM':
        return <p className="text-xs text-[#4b7a5e] dark:text-[#9dbfae] italic">{maskProfanity(message.body)}</p>;
      default:
        return <p className="whitespace-pre-wrap text-sm text-[#0c1f13] dark:text-[#e8f3ec]">{maskProfanity(message.body)}</p>;
    }
  };

  if (!isLoggedIn) {
    return (
      <div className="min-h-screen bg-[#f5faf6] dark:bg-[#0b1410] flex items-center justify-center px-4">
        <div className="text-center space-y-4 max-w-md">
          <MessageSquare className="w-16 h-16 text-[#bbf7d0] mx-auto" />
          <h1 className="font-display text-xl font-bold text-[#0c1f13] dark:text-[#e8f3ec]">Sign in to view messages</h1>
          <p className="text-sm text-[#4b7a5e] dark:text-[#9dbfae]">You need to be logged in to access your conversations.</p>
          <Link
            href="/login"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#16a34a] text-white font-semibold text-sm hover:bg-[#15803d] shadow-sm transition-colors"
          >
            <ShieldCheck className="w-4 h-4" />
            Sign In
          </Link>
        </div>
      </div>
    );
  }

  const selectedConversation =
    conversations.find(c => c.id === selectedConversationId) ??
    (draftConversation?.id === selectedConversationId ? draftConversation : null);
  const avatarTones = [
    'bg-emerald-600',
    'bg-blue-600',
    'bg-violet-600',
    'bg-amber-600',
    'bg-rose-600',
  ];
  const avatarTone = (name: string) =>
    avatarTones[(name.charCodeAt(0) || 0) % avatarTones.length];
  // Media message bodies are storage URLs — never surface the directory path
  // in the conversation list.
  const conversationPreview = (last: Conversation['lastMessage']) => {
    if (!last) return 'No messages yet';
    if (last.type === 'IMAGE') return '📷 Photo';
    if (last.type === 'VIDEO') return '🎥 Video';
    if (last.type === 'OFFER_CARD') return 'Offer card';
    if (last.type === 'ORDER_CARD') return 'Order card';
    return maskProfanity(last.body);
  };
  const filteredConversations = conversations.filter((c) =>
    (c.otherUser?.fullName || '').toLowerCase().includes(conversationSearch.toLowerCase())
  );

  return (
    <div className="flex h-full flex-col bg-[#f5faf6] dark:bg-[#0b1410] sm:h-auto sm:min-h-screen">
      <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col sm:space-y-4 sm:px-6 sm:py-8 lg:px-8">
        <div className="hidden sm:block">
          <span className="font-mono-data text-xs uppercase tracking-wider text-[#15803d] dark:text-[#4ade80] font-bold">
            Connect
          </span>
          <h1 className="font-display text-3xl sm:text-4xl font-black text-[#0c1f13] dark:text-[#e8f3ec] mt-1">
            Messages
          </h1>
        </div>

        {pageError && (
          <div className="bg-rose-50 border border-rose-200 px-4 py-3 rounded-xl text-sm text-rose-700" role="alert">
            {pageError}
          </div>
        )}

        <div className="flex min-h-0 flex-1 overflow-hidden bg-white dark:bg-[#122018] sm:h-[calc(100dvh-12rem)] sm:min-h-[540px] sm:max-h-[820px] sm:flex-none sm:rounded-3xl sm:border sm:border-[#bbf7d0] sm:dark:border-[#26432f] sm:shadow-sm">
          {/* Conversations */}
          <aside
            className={`w-full shrink-0 border-r border-[#bbf7d0] dark:border-[#26432f] flex flex-col md:w-72 ${
              selectedConversationId ? 'hidden md:flex' : 'flex'
            }`}
          >
            <div className="p-4 border-b border-[#bbf7d0] dark:border-[#26432f]">
              <div className="relative">
                <input
                  type="text"
                  value={conversationSearch}
                  onChange={(e) => setConversationSearch(e.target.value)}
                  placeholder="Search conversations..."
                  className="w-full rounded-full px-4 py-2.5 text-sm bg-[#f3f8f4] dark:bg-[#1b3023] text-[#0c1f13] dark:text-[#e8f3ec] placeholder:text-[#7ba58c] dark:text-[#7aa98d] focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30"
                />
              </div>
            </div>

            <div className="overflow-y-auto flex-1">
              {loading ? (
                <div className="p-4 space-y-3">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="animate-pulse flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-[#e8f2eb] dark:bg-[#26432f]" />
                      <div className="flex-1 space-y-2">
                        <div className="h-3 bg-[#e8f2eb] dark:bg-[#26432f] rounded w-1/2" />
                        <div className="h-2.5 bg-[#e8f2eb] dark:bg-[#26432f] rounded w-3/4" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : filteredConversations.length === 0 ? (
                <p className="p-6 text-center text-xs text-[#4b7a5e] dark:text-[#9dbfae]">
                  {conversationSearch ? 'No conversations match that search.' : 'No conversations yet.'}
                </p>
              ) : (
                filteredConversations.map((conv) => {
                  const active = selectedConversationId === conv.id;
                  return (
                    <button
                      key={conv.id}
                      onClick={() => selectConversation(conv)}
                      className={`w-full flex items-start gap-3 px-4 py-3.5 text-left transition-colors ${
                        active ? 'bg-[#ecf7ef] dark:bg-[#1b3023]' : ''
                      }`}
                      style={{
                        borderRight: active ? '2px solid #16a34a' : '2px solid transparent',
                      }}
                    >
                      <div className="relative shrink-0">
                        <div
                          className={`w-10 h-10 rounded-full ${avatarTone(conv.otherUser?.fullName || '?')} flex items-center justify-center text-white text-xs font-bold overflow-hidden`}
                        >
                          <SafeAvatarImage
                            src={conv.otherUser?.avatarUrl}
                            userId={conv.otherUser?.id}
                            className="w-full h-full object-cover"
                            fallback={
                              <span>
                                {(conv.otherUser?.fullName || '?')
                                  .split(' ')
                                  .map((n) => n[0])
                                  .join('')
                                  .slice(0, 2)}
                              </span>
                            }
                          />
                        </div>
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between mb-0.5 gap-1">
                          <span className="font-semibold text-sm text-[#0c1f13] dark:text-[#e8f3ec] truncate">
                            {conv.otherUser?.fullName || 'Member'}
                          </span>
                          <span className="text-[10px] text-[#7ba58c] dark:text-[#7aa98d] shrink-0 ml-1">
                            {formatTime(conv.updatedAt)}
                          </span>
                        </div>
                        <p className="text-xs text-[#4b7a5e] dark:text-[#9dbfae] truncate">
                          {typingIn[conv.id]
                            ? 'typing…'
                            : conversationPreview(conv.lastMessage)}
                        </p>
                      </div>
                      {conv.unreadCount > 0 && (
                        <span className="shrink-0 w-5 h-5 rounded-full text-white text-[10px] font-bold flex items-center justify-center bg-[#16a34a]">
                          {conv.unreadCount > 9 ? '9+' : conv.unreadCount}
                        </span>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </aside>

          {/* Chat */}
          <div
            className={`flex-1 flex flex-col min-w-0 ${
              selectedConversationId ? 'flex' : 'hidden md:flex'
            }`}
          >
            {selectedConversation ? (
              <>
                <header className="flex items-center gap-3 px-5 py-4 border-b border-[#bbf7d0] dark:border-[#26432f]">
                  <button
                    type="button"
                    onClick={() => {
                      setDraftConversation(null);
                      setSelectedConversationId(null);
                    }}
                    className="md:hidden p-2 rounded-lg text-[#4b7a5e] dark:text-[#9dbfae] hover:bg-[#f0fdf4] dark:hover:bg-[#1b3023]"
                    aria-label="Back to conversations"
                  >
                    <ArrowLeft className="w-5 h-5" />
                  </button>
                  <div
                    className={`w-10 h-10 rounded-full ${avatarTone(selectedConversation.otherUser?.fullName || '?')} flex items-center justify-center text-white text-xs font-bold shrink-0 overflow-hidden`}
                  >
                    <SafeAvatarImage
                      src={selectedConversation.otherUser?.avatarUrl}
                      userId={selectedConversation.otherUser?.id}
                      className="w-full h-full object-cover"
                      fallback={
                        <span>
                          {(selectedConversation.otherUser?.fullName || '?')
                            .split(' ')
                            .map((n) => n[0])
                            .join('')
                            .slice(0, 2)}
                        </span>
                      }
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold text-sm text-[#0c1f13] dark:text-[#e8f3ec] truncate">
                      {selectedConversation.otherUser?.fullName || 'Member'}
                    </p>
                    <p className="text-xs text-[#4b7a5e] dark:text-[#9dbfae]">
                      {selectedConversation.otherUser?.courseOrDept || 'TAU member'}
                    </p>
                  </div>
                  <div className="ml-auto flex items-center gap-2">
                    <Link
                      href={`/profile/${selectedConversation.otherUser?.id}`}
                      className="p-2 rounded-full text-[#4b7a5e] dark:text-[#9dbfae] hover:bg-[#f0fdf4] dark:hover:bg-[#1b3023] hover:text-[#16a34a]"
                      title="View profile"
                    >
                      <User className="w-5 h-5" />
                    </Link>
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => setShowChatMenu((open) => !open)}
                        className="p-2 rounded-full text-[#4b7a5e] dark:text-[#9dbfae] hover:bg-[#f0fdf4] dark:hover:bg-[#1b3023] hover:text-[#16a34a]"
                        aria-label="Conversation options"
                        aria-expanded={showChatMenu}
                      >
                        <MoreVertical className="w-5 h-5" />
                      </button>
                      {showChatMenu && (
                        <>
                          <div className="fixed inset-0 z-30" onClick={() => setShowChatMenu(false)} aria-hidden="true" />
                          <div className="absolute right-0 top-full mt-2 z-40 w-52 bg-white dark:bg-[#122018] rounded-xl border border-[#bbf7d0] dark:border-[#26432f] shadow-xl p-1.5">
                            <Link
                              href={`/profile/${selectedConversation.otherUser?.id}`}
                              onClick={() => setShowChatMenu(false)}
                              className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-[#4b7a5e] dark:text-[#9dbfae] hover:bg-[#f0fdf4] dark:hover:bg-[#1b3023]"
                            >
                              <User className="w-4 h-4" />
                              View profile
                            </Link>
                            <button
                              type="button"
                              onClick={openReportDialog}
                              className="flex items-center gap-2 w-full px-3 py-2 rounded-lg text-sm text-amber-700 hover:bg-amber-50"
                            >
                              <Flag className="w-4 h-4" />
                              Report conversation
                            </button>
                            <button
                              type="button"
                              onClick={() => void deleteConversation()}
                              className="flex items-center gap-2 w-full px-3 py-2 rounded-lg text-sm text-rose-600 hover:bg-rose-50"
                            >
                              <Trash2 className="w-4 h-4" />
                              Delete conversation
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                </header>

                <div className="relative flex-1 min-h-0">
                  <div
                    ref={messagesContainerRef}
                    onScroll={handleScroll}
                    className="absolute inset-0 overflow-y-auto px-5 py-4 space-y-3"
                  >
                    {hasMore && (
                      <div className="text-center">
                        <button
                          onClick={() => loadMessages(selectedConversationId!, true)}
                          disabled={loading}
                          className="text-xs text-[#4b7a5e] dark:text-[#9dbfae] hover:text-[#16a34a] py-2"
                        >
                          Load earlier messages
                        </button>
                      </div>
                    )}

                    {messages.map((msg) => (
                      <MessageBubble
                        key={msg.id}
                        message={msg}
                        isOwn={msg.senderId === userId}
                        formatTime={formatTime}
                        renderContent={renderMessageContent}
                        onUnsend={unsendMessage}
                        onReport={openMessageReport}
                      />
                    ))}

                    {typingIn[selectedConversationId || ''] && (
                      <div className="flex items-center gap-2" aria-live="polite">
                        <div className="flex items-center gap-1 px-3 py-2.5 bg-[#e9f4ee] dark:bg-[#1f3528] rounded-2xl">
                          {[0, 150, 300].map((delay) => (
                            <span
                              key={delay}
                              style={{ animationDelay: `${delay}ms` }}
                              className="w-1.5 h-1.5 rounded-full bg-[#16a34a] animate-bounce"
                            />
                          ))}
                        </div>
                        <span className="text-[11px] text-[#4b7a5e] dark:text-[#9dbfae]">
                          {selectedConversation.otherUser?.fullName?.split(' ')[0]} is typing…
                        </span>
                      </div>
                    )}
                    <div ref={messagesEndRef} />
                  </div>
                  {showJumpButton && (
                    <button
                      type="button"
                      onClick={() => {
                        const el = messagesContainerRef.current;
                        if (el) {
                          el.scrollTop = el.scrollHeight;
                          isAtBottomRef.current = true;
                          shouldScrollRef.current = false;
                        }
                        setShowJumpButton(false);
                      }}
                      className="absolute bottom-3 right-5 px-3 py-1.5 rounded-full bg-white dark:bg-[#122018] text-[#15803d] dark:text-[#4ade80] text-xs font-semibold border border-[#bbf7d0] dark:border-[#26432f] shadow"
                    >
                      ↓ Latest
                    </button>
                  )}
                </div>

                <div className="px-5 py-4 border-t border-[#bbf7d0] dark:border-[#26432f]">
                  {pendingAttachments.length > 0 && (
                    <div className="flex flex-wrap gap-2 mb-3">
                      {pendingAttachments.map((attachment) => (
                        <div key={attachment.key} className="relative inline-block">
                          {attachment.type === 'VIDEO' ? (
                            <video
                              src={attachment.previewUrl}
                              muted
                              className="w-24 h-20 rounded-xl object-cover bg-[#e8f2eb] dark:bg-[#26432f]"
                            />
                          ) : (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={attachment.previewUrl}
                              alt="Attachment preview"
                              className="w-24 h-20 rounded-xl object-cover bg-[#e8f2eb] dark:bg-[#26432f]"
                            />
                          )}
                          <button
                            type="button"
                            onClick={() => removePendingAttachment(attachment.key)}
                            className="absolute -top-2 -right-2 p-1 rounded-full bg-rose-500 text-white shadow-sm"
                            aria-label="Remove attachment"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                          <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-black/60 text-white text-[9px] font-semibold">
                            {attachment.type === 'VIDEO' ? 'Video' : 'Photo'}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                  <form onSubmit={(e) => { void sendMessage(e); }} className="flex items-end gap-2">
                    <input
                      type="file"
                      ref={fileInputRef}
                      accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"
                      multiple
                      onChange={handleImageSelect}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="p-2 rounded-full text-[#4b7a5e] dark:text-[#9dbfae] hover:bg-[#f0fdf4] dark:hover:bg-[#1b3023] self-end"
                      aria-label="Attach image"
                    >
                      <Paperclip className="w-5 h-5" />
                    </button>
                    <div className="relative flex-1">
                      <textarea
                        ref={composerRef}
                        value={newMessage}
                        onChange={handleComposerChange}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault();
                            void sendMessage();
                          }
                        }}
                        placeholder={`Message ${selectedConversation.otherUser?.fullName || 'member'}...`}
                        rows={1}
                        className="w-full resize-none rounded-full px-4 py-2.5 pr-10 bg-[#f3f8f4] dark:bg-[#1b3023] text-sm text-[#0c1f13] dark:text-[#e8f3ec] placeholder:text-[#7ba58c] dark:text-[#7aa98d] focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 max-h-24"
                        disabled={sending}
                      />
                      <button
                        type="button"
                        onClick={() => setShowEmojiPicker((open) => !open)}
                        className="absolute right-2 bottom-1.5 p-2 rounded-full text-[#4b7a5e] dark:text-[#9dbfae] hover:bg-[#e8f2eb] dark:hover:bg-[#26432f]"
                        aria-label="Add emoji"
                        aria-expanded={showEmojiPicker}
                      >
                        <Smile className="w-5 h-5" />
                      </button>
                      {showEmojiPicker && (
                        <div
                          ref={emojiPickerRef}
                          className="absolute bottom-full right-0 mb-2 z-20 w-64 p-2 bg-white dark:bg-[#122018] rounded-xl border border-[#bbf7d0] dark:border-[#26432f] shadow-xl"
                        >
                          <div className="grid grid-cols-8 gap-0.5">
                            {EMOJIS.map((emoji) => (
                              <button
                                key={emoji}
                                type="button"
                                onClick={() => addEmoji(emoji)}
                                className="p-1.5 text-lg rounded-lg hover:bg-[#f0fdf4] dark:hover:bg-[#1b3023]"
                              >
                                {emoji}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                    <button
                      type="submit"
                      disabled={sending || (!newMessage.trim() && pendingAttachments.length === 0)}
                      className="w-10 h-10 rounded-full bg-[#16a34a] text-white flex items-center justify-center shrink-0 self-end hover:bg-[#15803d] disabled:opacity-40"
                      aria-label="Send message"
                    >
                      <Send className="w-5 h-5" />
                    </button>
                  </form>
                </div>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center text-center px-6">
                <div>
                  <MessageSquare className="w-16 h-16 text-[#bbf7d0] mx-auto" />
                  <h2 className="font-display text-xl font-bold text-[#0c1f13] dark:text-[#e8f3ec] mt-3">
                    Select a conversation
                  </h2>
                  <p className="text-sm text-[#4b7a5e] dark:text-[#9dbfae] mt-1">
                    Choose someone from the list to start chatting.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>

        {zoomedImage && (
          <div
            className="fixed inset-0 z-[160] flex items-center justify-center bg-black/85 p-4 !m-0"
            onClick={() => setZoomedImage(null)}
            role="dialog"
            aria-modal="true"
            aria-label="Image preview"
          >
            <img
              src={zoomedImage}
              alt="Image preview enlarged"
              className="max-w-full max-h-[90vh] object-contain rounded-lg shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            />
            <button
              type="button"
              onClick={() => setZoomedImage(null)}
              className="absolute top-5 right-5 p-2 rounded-full bg-white/15 text-white hover:bg-white/25 transition-colors"
              aria-label="Close image preview"
            >
              <X className="w-6 h-6" />
            </button>
          </div>
        )}

        {showReportDialog && (
          <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 !m-0">
            <div className="absolute inset-0 bg-[#052e16]/50 backdrop-blur-sm" onClick={() => !reportSubmitting && setShowReportDialog(false)} aria-hidden="true" />
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Report conversation"
              className="relative w-full max-w-md bg-white dark:bg-[#122018] rounded-2xl border border-[#bbf7d0] dark:border-[#26432f] shadow-2xl p-6 space-y-4"
            >
              <div>
                <h2 className="font-display text-xl font-black text-[#0c1f13] dark:text-[#e8f3ec]">Report conversation</h2>
                <p className="text-sm text-[#4b7a5e] dark:text-[#9dbfae] mt-1 leading-relaxed">
                  Report {selectedConversation?.otherUser?.fullName} to the admins. The other person is not notified.
                </p>
              </div>
              <label className="block">
                <span className="block text-xs font-bold uppercase tracking-wider text-[#4b7a5e] dark:text-[#9dbfae] mb-1">Reason</span>
                <select
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#bbf7d0] dark:border-[#26432f] text-sm"
                >
                  {REPORT_REASONS.map((reason) => (
                    <option key={reason.value} value={reason.value}>{reason.label}</option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="block text-xs font-bold uppercase tracking-wider text-[#4b7a5e] dark:text-[#9dbfae] mb-1">What happened?</span>
                <textarea
                  value={reportDescription}
                  onChange={(e) => setReportDescription(e.target.value)}
                  rows={4}
                  placeholder="Describe the issue (at least 10 characters)"
                  className="w-full px-3 py-2 rounded-xl border border-[#bbf7d0] dark:border-[#26432f] text-sm text-[#0c1f13] dark:text-[#e8f3ec] resize-none"
                />
              </label>
              {reportMessage && (
                <p
                  className={`rounded-xl px-3 py-2 text-sm font-semibold leading-snug ${
                    reportMessage.startsWith('Report submitted')
                      ? 'bg-[#dcfce7] text-[#15803d] dark:text-[#4ade80]'
                      : 'bg-rose-50 text-rose-700'
                  }`}
                  role="alert"
                >
                  {reportMessage}
                </p>
              )}
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#bbf7d0] dark:border-[#26432f]/60">
                <button
                  type="button"
                  onClick={() => setShowReportDialog(false)}
                  disabled={reportSubmitting}
                  className="px-4 py-2 rounded-xl border border-[#bbf7d0] dark:border-[#26432f] text-sm font-semibold text-[#4b7a5e] dark:text-[#9dbfae]"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => void submitReport()}
                  disabled={reportSubmitting || reportDescription.trim().length < 10}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-600 text-white text-sm font-semibold disabled:opacity-50"
                >
                  <Flag className="w-4 h-4" />
                  {reportSubmitting ? 'Submitting…' : 'Submit report'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
function MessageBubble({ message, isOwn, formatTime, renderContent, onUnsend, onReport }: {
  message: any;
  isOwn: boolean;
  formatTime: (dateStr: string) => string;
  renderContent: (message: any) => React.ReactNode;
  onUnsend: (messageId: string) => void;
  onReport: (messageId: string) => void;
}) {
  const [showMenu, setShowMenu] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number } | null>(null);
  const isMedia = message.type === 'IMAGE' || message.type === 'VIDEO';

  // Render the dropdown in a portal so the conversation scroll area cannot
  // clip it, and place it on whichever side of the button has room.
  const positionMenu = useCallback(() => {
    if (!menuButtonRef.current) return;
    const rect = menuButtonRef.current.getBoundingClientRect();
    const viewHeight = window.visualViewport?.height ?? window.innerHeight;
    const menuWidth = 170;
    const menuHeight = 42;
    const below = viewHeight - rect.bottom > menuHeight + 12;
    const desiredTop = below ? rect.bottom + 6 : rect.top - menuHeight - 6;
    setMenuPos({
      top: Math.max(8, Math.min(desiredTop, viewHeight - menuHeight - 8)),
      left: Math.max(8, Math.min(rect.right - menuWidth, window.innerWidth - menuWidth - 8)),
    });
  }, []);

  const toggleMenu = () => {
    if (!showMenu) positionMenu();
    setShowMenu((open) => !open);
  };

  useEffect(() => {
    if (!showMenu) return;
    const onResize = () => positionMenu();
    window.addEventListener('resize', onResize);
    window.visualViewport?.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.visualViewport?.removeEventListener('resize', onResize);
    };
  }, [showMenu, positionMenu]);
  return (
    <div className={`flex ${isOwn ? 'justify-end' : 'justify-start'}`}>
      <div className={`max-w-[70%] ${isOwn ? 'flex flex-col items-end' : 'flex flex-col items-start'}`}>
        {!isOwn && (
          <div className="flex items-center gap-1 mb-1">
            <div className="w-6 h-6 rounded-full bg-[#16a34a] text-white text-[10px] font-bold flex items-center justify-center font-mono-data overflow-hidden">
              <SafeAvatarImage
                src={message.sender.avatarUrl}
                userId={message.sender.id}
                className="w-full h-full object-cover"
                fallback={
                  <span>
                    {message.sender.fullName.split(' ').map((n: string) => n[0]).join('').slice(0, 2)}
                  </span>
                }
              />
            </div>
            <span className="text-xs text-[#4b7a5e] dark:text-[#9dbfae] font-medium">{message.sender.fullName}</span>
          </div>
        )}
        <div
          className={`relative max-w-xs lg:max-w-sm ${
            isMedia
              ? 'bg-transparent'
              : `rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                  isOwn
                    ? 'bg-[#16a34a] text-white rounded-br-[4px]'
                    : 'bg-[#e9f4ee] text-[#0c1f13] dark:bg-[#1f3528] dark:text-[#e8f3ec] rounded-bl-[4px]'
                }`
          }`}
        >
          {renderContent(message)}
        </div>
        <div className="flex items-center gap-1 mt-1 text-[10px]">
          <span className={isOwn ? 'text-[#16a34a]' : 'text-[#4b7a5e] dark:text-[#9dbfae]'}>{formatTime(message.createdAt)}</span>
          {isOwn && (
            message.isRead
              ? <CheckCheck className="w-3.5 h-3.5 text-[#16a34a]" aria-label="Read" />
              : <Check className="w-3.5 h-3.5 text-[#4b7a5e] dark:text-[#9dbfae]" aria-label="Sent" />
          )}
          <div className="relative ml-1">
            <button
              ref={menuButtonRef}
              type="button"
              onClick={toggleMenu}
              className="p-1 rounded-full text-[#4b7a5e] dark:text-[#9dbfae] hover:bg-[#f0fdf4] dark:hover:bg-[#1b3023] hover:text-rose-600 transition-colors opacity-60 hover:opacity-100"
              title="Message options"
              aria-label="Message options"
            >
              <MoreVertical className="w-3.5 h-3.5" />
            </button>
            {showMenu && menuPos && typeof document !== 'undefined' &&
              createPortal(
                <>
                  <div className="fixed inset-0 z-[190]" onClick={() => setShowMenu(false)} aria-hidden="true" />
                  {isOwn ? (
                    <button
                      type="button"
                      onClick={() => { setShowMenu(false); onUnsend(message.id); }}
                      style={{ top: menuPos.top, left: menuPos.left }}
                      className="fixed z-[200] flex items-center gap-1.5 whitespace-nowrap px-3 py-2 rounded-lg bg-white dark:bg-[#122018] border border-[#bbf7d0] dark:border-[#26432f] shadow-xl text-sm font-semibold text-rose-600 hover:bg-rose-50 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                      Unsend
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => { setShowMenu(false); onReport(message.id); }}
                      style={{ top: menuPos.top, left: menuPos.left }}
                      className="fixed z-[200] flex items-center gap-1.5 whitespace-nowrap px-3 py-2 rounded-lg bg-white dark:bg-[#122018] border border-[#bbf7d0] dark:border-[#26432f] shadow-xl text-sm font-semibold text-amber-700 hover:bg-amber-50 transition-colors"
                    >
                      <Flag className="w-4 h-4" />
                      Report message
                    </button>
                  )}
                </>,
                document.body
              )}
          </div>
        </div>
      </div>
    </div>
  );
}
export default function MessagesPage() {
  return (
    <Suspense fallback={null}>
      <MessagesPageContent />
    </Suspense>
  );
}
