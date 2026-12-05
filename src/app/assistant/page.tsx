'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useSession } from 'next-auth/react';
import { formatPHP } from '@/lib/utils';
import { maskProfanity } from '@/lib/profanity';
import {
  Sparkles,
  Send,
  Loader2,
  ShieldCheck,
  Star,
  MessageSquare,
  ShoppingBag,
  GraduationCap,
  MapPin,
  DollarSign,
  RotateCcw,
  ThumbsUp,
  ThumbsDown,
  Menu,
  BookOpen,
  Wallet,
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  sources?: Array<{ title: string; url: string }>;
  listings?: Array<{
    title: string;
    price: string;
    category: string;
    seller: string;
    trustScore?: number;
    url: string;
    imageUrl?: string | null;
  }>;
  timestamp: Date;
}

interface Source {
  title: string;
  url: string;
}

const SUGGESTED_PROMPTS = [
  'What can I sell on e-benTAU?',
  'How do I meet a seller safely?',
  'Show me the calculators for sale',
  'How does cash at meetup work?',
  'How do I report a scam?',
  'What is my trust score?',
  'Find me a tutor for Math',
  'How do I post a need?',
];

const QUICK_ACTIONS = [
  { label: 'Marketplace Help', icon: ShoppingBag, prompt: 'How do I buy and sell on the marketplace?' },
  { label: 'Tutoring Guide', icon: GraduationCap, prompt: 'How does peer tutoring work?' },
  { label: 'Safe Meetup', icon: MapPin, prompt: 'What are the Safe Meetup spots and how do they work?' },
  { label: 'Payments', icon: DollarSign, prompt: 'How do PayMongo payments and escrow work?' },
  { label: 'Trust Score', icon: Star, prompt: 'How is Trust Score calculated?' },
  { label: 'My Account', icon: Wallet, prompt: 'What is my verification status and wallet balance?' },
  { label: 'Report Issues', icon: ShieldCheck, prompt: 'How do I report a scam or policy violation?' },
];

function renderInline(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\([^)]+\))/g);
  return parts.map((part, index) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={index}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return <em key={index}>{part.slice(1, -1)}</em>;
    }
    const linkMatch = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (linkMatch) {
      let href = linkMatch[2];
      if (/^https?:\/\//i.test(href)) {
        try {
          const url = new URL(href);
          href = `${url.pathname}${url.search}${url.hash}` || '/';
        } catch {
          href = '#';
        }
      }
      return (
        <a
          key={index}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 rounded-lg bg-[#16a34a] px-2 py-0.5 text-xs font-semibold text-white transition hover:bg-[#15803d]"
        >
          {linkMatch[1]}
        </a>
      );
    }
    return <span key={index}>{part}</span>;
  });
}

function MarkdownText({ content }: { content: string }) {
  const lines = content.split('\n');
  const elements: React.ReactNode[] = [];
  const listItems: React.ReactNode[] = [];

  const flushList = () => {
    if (listItems.length > 0) {
      elements.push(
        <ul key={`list-${elements.length}`} className="my-2 list-disc space-y-1 pl-5 text-sm">
          {listItems.splice(0, listItems.length).map((item, index) => (
            <li key={index}>{item}</li>
          ))}
        </ul>
      );
    }
  };

  lines.forEach((line, index) => {
    const trimmed = line.trim();
    if (trimmed === '') {
      flushList();
      elements.push(<div key={`spacer-${index}`} className="h-1" />);
      return;
    }
    if (/^[-*]\s+/.test(trimmed)) {
      listItems.push(renderInline(trimmed.replace(/^[-*]\s+/, '')));
      return;
    }
    flushList();
    elements.push(
      <p key={`p-${index}`} className="text-sm leading-relaxed">
        {renderInline(trimmed)}
      </p>
    );
  });

  flushList();
  return <div className="space-y-1">{elements}</div>;
}

export default function AssistantPage() {
  const { data: session, status } = useSession();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');

  useEffect(() => {
    const previousHeight = document.body.style.height;
    const previousOverflow = document.body.style.overflow;
    document.body.style.height = '100dvh';
    document.body.style.overflow = 'hidden';
    document.body.classList.add('assistant-page');
    return () => {
      document.body.style.height = previousHeight;
      document.body.style.overflow = previousOverflow;
      document.body.classList.remove('assistant-page');
    };
  }, []);
  const [loading, setLoading] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(true);
  const [showQuickActions, setShowQuickActions] = useState(true);
  const [showSources, setShowSources] = useState<Record<string, boolean>>({});
  const [feedback, setFeedback] = useState<Record<string, 'up' | 'down'>>({});

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const historyLoadedRef = useRef(false);

  const isLoggedIn = status === 'authenticated';
  const userId = (session?.user as any)?.id;
  const isVerified = isLoggedIn && (session?.user as any)?.status === 'VERIFIED';

  // Restore this user's previous assistant conversation from the database.
  useEffect(() => {
    if (!isVerified || historyLoadedRef.current) return;
    historyLoadedRef.current = true;
    fetch('/api/assistant/history')
      .then((res) => (res.ok ? res.json() : { messages: [] }))
      .then((data) => {
        const restored: Message[] = (data.messages || []).map((item: any) => ({
          id: item.id || makeId(),
          role: item.role === 'assistant' ? 'assistant' : 'user',
          content: typeof item.content === 'string' ? item.content : '',
          timestamp: new Date(item.createdAt || Date.now()),
        }));
        if (restored.length > 0) {
          setMessages(restored);
          setShowSuggestions(false);
          setShowQuickActions(false);
        }
      })
      .catch(() => {
        historyLoadedRef.current = false;
      });
  }, [isVerified, userId]);

  // Only follow new messages. Clearing history or a fresh page load should
  // leave the view at the top instead of jumping down.
  const previousMessageCountRef = useRef(0);
  useEffect(() => {
    if (messages.length > previousMessageCountRef.current && messages.length > 0) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
    previousMessageCountRef.current = messages.length;
  }, [messages]);

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!input.trim() || loading) return;

    const userMessage: Message = {
      id: makeId(),
      role: 'user',
      content: maskProfanity(input),
      timestamp: new Date(),
    };

    setMessages(prev => [...prev, userMessage]);
    const currentInput = input;
    setInput('');
    setShowSuggestions(false);
    setShowQuickActions(false);
    setLoading(true);

    try {
      const res = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: currentInput,
          history: messages.map(m => ({ role: m.role, content: m.content })),
        }),
      });

      if (!res.ok) throw new Error('Failed to get response');

      const data = await res.json();

      const assistantMessage: Message = {
        id: makeId(),
        role: 'assistant',
        content: data.response,
        sources: data.sources,
        listings: data.listings,
        timestamp: new Date(),
      };

      setMessages(prev => [...prev, assistantMessage]);
    } catch (error) {
      console.error('Assistant error:', error);
      const errorMessage: Message = {
        id: makeId(),
        role: 'assistant',
        content: 'Sorry, I encountered an error. Please try again or rephrase your question.',
        timestamp: new Date(),
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setLoading(false);
    }
  };

  const handleQuickAction = (prompt: string) => {
    setInput(prompt);
    handleSend();
  };

  const handleFeedback = (messageId: string, type: 'up' | 'down') => {
    setFeedback(prev => ({ ...prev, [messageId]: type }));
    fetch('/api/assistant/feedback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messageId, feedback: type }),
    }).catch(() => {});
  };

  const toggleSources = (messageId: string) => {
    setShowSources(prev => ({ ...prev, [messageId]: !prev[messageId] }));
  };

  const clearChat = () => {
    fetch('/api/assistant/history', { method: 'DELETE' }).catch(() => {});
    setMessages([]);
    setInput('');
    setFeedback({});
    setShowSources({});
    setShowSuggestions(true);
    setShowQuickActions(true);
    inputRef.current?.focus();
  };

  if (!isLoggedIn || !isVerified) {
    return (
      <div className="h-full overflow-hidden flex items-center justify-center bg-[#f5faf6] dark:bg-[#0b1410] px-4 py-10">
        <div className="w-full max-w-md bg-white dark:bg-[#122018] rounded-2xl border border-[#bbf7d0] dark:border-[#26432f] p-6 shadow-xl">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 rounded-xl bg-[#f0fdf4] dark:bg-[#1b3023]">
              <Sparkles className="w-6 h-6 text-[#16a34a] dark:text-[#4ade80]" />
            </div>
            <div>
              <h3 className="font-display text-lg font-bold text-[#0c1f13] dark:text-[#e8f3ec]">AI Campus Assistant</h3>
              <p className="text-sm text-[#4b7a5e] dark:text-[#9dbfae]">Sign in to get personalized help</p>
            </div>
          </div>
          <p className="text-sm text-[#4b7a5e] dark:text-[#9dbfae] mb-4">
            The assistant can help you navigate e-benTAU, explain features, find products and tutors, and answer policy questions.
          </p>
          <div className="flex gap-2">
            <a href="/login" className="flex-1 px-4 py-2.5 rounded-xl bg-[#16a34a] text-white font-semibold text-sm text-center hover:bg-[#15803d] transition-colors">
              Sign In
            </a>
            <a href="/register" className="flex-1 px-4 py-2.5 rounded-xl border border-[#bbf7d0] text-[#4b7a5e] font-semibold text-sm text-center hover:border-[#16a34a] hover:text-[#16a34a] transition-colors">
              Register
            </a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-[#f5faf6] dark:bg-[#0b1410]">
      <div className="mx-auto flex w-full max-w-7xl min-h-0 flex-1 flex-col sm:px-6 lg:px-8">
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-white dark:bg-[#122018] sm:rounded-3xl sm:border sm:border-[#bbf7d0] sm:dark:border-[#26432f] sm:shadow-sm">
          {/* Header */}
          <div className="flex items-center justify-between px-5 py-4 border-b border-[#bbf7d0] dark:border-[#26432f] bg-[#f5faf6] dark:bg-[#122018]">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-xl bg-[#f0fdf4] dark:bg-[#1b3023]">
                <Sparkles className="w-5 h-5 text-[#16a34a] dark:text-[#4ade80]" />
              </div>
              <div>
                <h3 className="font-display text-base sm:text-lg font-bold text-[#0c1f13] dark:text-[#e8f3ec]">AI Campus Assistant</h3>
                <p className="text-[11px] sm:text-xs text-[#4b7a5e] dark:text-[#9dbfae]">Ask me anything about e-benTAU</p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={clearChat}
                className="p-2 rounded-lg text-[#4b7a5e] dark:text-[#9dbfae] hover:text-[#16a34a] hover:bg-[#f0fdf4] dark:hover:bg-[#1b3023] transition-colors"
                title="Clear chat"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Quick Actions */}
          {showQuickActions && messages.length === 0 && (
            <div className="p-3 sm:p-4 border-b border-[#bbf7d0]/60 dark:border-[#26432f]/60">
              <p className="text-xs text-[#4b7a5e] dark:text-[#9dbfae] mb-2 sm:mb-3 font-semibold">Quick Help</p>
              <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4">
                {QUICK_ACTIONS.map((action) => (
                  <button
                    key={action.label}
                    onClick={() => handleQuickAction(action.prompt)}
                    className="flex flex-col items-center gap-1 rounded-lg border border-[#bbf7d0] px-2 py-2 text-center transition hover:border-[#16a34a] hover:bg-[#f0fdf4] dark:border-[#26432f] dark:hover:bg-[#1b3023]"
                  >
                    <action.icon className="w-4 h-4 text-[#16a34a] dark:text-[#4ade80]" />
                    <span className="text-[10px] font-medium leading-tight text-[#0c1f13] dark:text-[#e8f3ec]">{action.label}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Messages */}
          <div className="relative flex-1 min-h-0">
            <div
              ref={messagesContainerRef}
              className="absolute inset-0 overflow-y-auto p-3 space-y-3"
            >
            {messages.length === 0 && showSuggestions && (
              <div className="space-y-3">
                <p className="text-xs text-[#4b7a5e] dark:text-[#9dbfae] text-center mb-2">Try asking:</p>
                <div className="space-y-2">
                  {SUGGESTED_PROMPTS.slice(0, 4).map((prompt) => (
                    <button
                      key={prompt}
                      onClick={() => { setInput(prompt); handleSend(); }}
                      className="w-full rounded-lg border border-[#bbf7d0] px-3 py-2 text-left text-xs text-[#4b7a5e] transition hover:border-[#16a34a] hover:bg-[#f0fdf4] dark:border-[#26432f] dark:text-[#9dbfae] dark:hover:bg-[#1b3023]"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((message) => (
              <div key={message.id} className={`flex gap-3 ${message.role === 'user' ? 'flex-row-reverse' : ''}`}>
                <div className={`flex-shrink-0 w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center ${message.role === 'user' ? 'bg-[#16a34a] text-white' : 'bg-[#f0fdf4] dark:bg-[#1b3023] text-[#16a34a] dark:text-[#4ade80]'}`}>
                  {message.role === 'user' ? (
                    <MessageSquare className="w-4 h-4" />
                  ) : (
                    <Sparkles className="w-4 h-4" />
                  )}
                </div>
                <div className={`flex-1 max-w-[80%] ${message.role === 'user' ? 'text-right' : ''}`}>
                  <div className={`${message.role === 'user' ? 'inline-block' : 'block'} px-3 sm:px-4 py-2.5 rounded-2xl ${message.role === 'user' ? 'bg-[#16a34a] text-white' : 'bg-white dark:bg-[#1b3023] border border-[#bbf7d0] dark:border-[#26432f] text-[#0c1f13] dark:text-[#e8f3ec]'}`}>
                    {message.role === 'user' ? (
                      <p className="text-sm whitespace-pre-wrap">{message.content}</p>
                    ) : (
                      <MarkdownText content={message.content} />
                    )}
                  </div>
                  {message.role === 'assistant' && message.listings && message.listings.length > 0 && (
                    <div className="mt-2 grid gap-2 sm:grid-cols-2">
                      {message.listings.map((listing, index) => (
                        <a
                          key={`${listing.url}-${index}`}
                          href={listing.url}
                          className="flex gap-3 rounded-2xl border border-[#bbf7d0] dark:border-[#26432f] bg-white dark:bg-[#122018] p-3 shadow-sm transition hover:border-[#16a34a] hover:shadow-md"
                        >
                          {listing.imageUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={listing.imageUrl}
                              alt={listing.title}
                              className="h-20 w-20 flex-shrink-0 rounded-xl object-cover"
                              loading="lazy"
                            />
                          ) : (
                            <div className="flex h-20 w-20 flex-shrink-0 items-center justify-center rounded-xl bg-[#f0fdf4] text-2xl text-gray-300 dark:bg-[#1b3023]">
                              📦
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-[#0c1f13] dark:text-[#e8f3ec]">{listing.title}</p>
                            <p className="mt-1 text-sm font-bold text-[#16a34a] dark:text-[#4ade80]">{listing.price}</p>
                            <p className="mt-1 text-xs text-[#4b7a5e] dark:text-[#9dbfae]">{listing.category} · {listing.seller}</p>
                            {listing.trustScore !== undefined && (
                              <p className="mt-1 text-xs text-[#4b7a5e] dark:text-[#9dbfae]">Trust: {Number(listing.trustScore).toFixed(1)}/5.0</p>
                            )}
                          </div>
                        </a>
                      ))}
                    </div>
                  )}
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-[10px] text-[#4b7a5e] dark:text-[#9dbfae]">
                      {message.timestamp.toLocaleTimeString('en-PH', { hour: '2-digit', minute: '2-digit' })}
                    </span>
                    {message.role === 'assistant' && message.sources && message.sources.length > 0 && (
                      <button
                        onClick={() => toggleSources(message.id)}
                        className="text-[10px] text-[#16a34a] hover:underline flex items-center gap-1"
                      >
                        <BookOpen className="w-3 h-3" />
                        Sources ({message.sources.length})
                      </button>
                    )}
                    {message.role === 'assistant' && (
                      <div className="flex items-center gap-1 ml-auto">
                        <button
                          onClick={() => handleFeedback(message.id, 'up')}
                          className={cn('p-1 rounded text-[10px] transition-colors', feedback[message.id] === 'up' ? 'text-[#16a34a] bg-[#dcfce7]' : 'text-[#bbf7d0] hover:text-[#16a34a]')}
                          title="Helpful"
                        >
                          <ThumbsUp className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleFeedback(message.id, 'down')}
                          className={cn('p-1 rounded text-[10px] transition-colors', feedback[message.id] === 'down' ? 'text-rose-500 bg-rose-50' : 'text-[#bbf7d0] hover:text-rose-500')}
                          title="Not helpful"
                        >
                          <ThumbsDown className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                  {showSources[message.id] && message.sources && (
                    <div className={`mt-2 ml-10 ${message.role === 'user' ? 'mr-10' : ''} p-3 rounded-xl bg-[#f5faf6] dark:bg-[#16271d] border border-[#bbf7d0] dark:border-[#26432f] text-xs text-[#4b7a5e] dark:text-[#9dbfae] space-y-1`}>
                      <p className="font-semibold text-[#0c1f13] dark:text-[#e8f3ec]">Sources:</p>
                      {message.sources.map((source, i) => {
                        let href = source.url;
                        if (/^https?:\/\//i.test(href)) {
                          try {
                            const url = new URL(href);
                            href = `${url.pathname}${url.search}${url.hash}` || '/';
                          } catch {
                            href = '#';
                          }
                        }
                        return (
                          <a key={i} href={href} target="_blank" rel="noopener noreferrer" className="text-[#16a34a] dark:text-[#4ade80] hover:underline flex items-center gap-1">
                            <BookOpen className="w-3 h-3" />
                            {source.title}
                          </a>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            ))}
            <div ref={messagesEndRef} />
            {loading && (
              <div className="flex justify-center gap-1 py-2">
                <div className="w-2 h-2 rounded-full bg-[#16a34a] animate-bounce" style={{ animationDelay: '0ms' }} />
                <div className="w-2 h-2 rounded-full bg-[#16a34a] animate-bounce" style={{ animationDelay: '150ms' }} />
                <div className="w-2 h-2 rounded-full bg-[#16a34a] animate-bounce" style={{ animationDelay: '300ms' }} />
              </div>
            )}
          </div>
          </div>

          {/* Input */}
          <div className="p-3 sm:p-4 border-t border-[#bbf7d0] dark:border-[#26432f] bg-[#f5faf6] dark:bg-[#122018] sm:rounded-b-3xl">
            <form onSubmit={handleSend} className="flex gap-2">
              <textarea
                ref={inputRef}
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
                placeholder="Ask me anything..."
                rows={1}
                className="flex-1 min-w-0 px-3 sm:px-4 py-2.5 rounded-xl border border-[#bbf7d0] dark:border-[#26432f] bg-white dark:bg-[#1b3023] text-base sm:text-sm text-[#0c1f13] dark:text-[#e8f3ec] placeholder:text-[#7ba58c] dark:placeholder:text-[#7aa98d] resize-none focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:border-[#16a34a] max-h-24"
                disabled={loading}
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                className="p-2.5 rounded-xl bg-[#16a34a] text-white hover:bg-[#15803d] transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex-shrink-0"
              >
                <Send className="w-5 h-5" />
              </button>
            </form>
            <p className="hidden sm:block text-[10px] text-[#4b7a5e] dark:text-[#9dbfae] text-center mt-2">
              AI Assistant • Responses based on e-benTAU policies & knowledge base •{' '}
              <a href="/policies/academic-integrity" className="underline hover:text-[#16a34a] dark:hover:text-[#4ade80]">Academic Integrity</a>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function makeId(): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}