'use client';

import React, { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { formatPHP } from '@/lib/utils';
import {
  MessageSquare,
  Star,
  MapPin,
  ShieldCheck,
  Calendar,
  Clock,
  Award,
  Heart,
  X,
  DollarSign,
  Loader2,
  ArrowLeft,
  XCircle,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { SafeAvatarImage } from '@/components/profile/SafeProfileImage';

interface NeedThread {
  id: string;
  title: string;
  body: string;
  status: string;
  budgetMinCentavos: number | null;
  budgetMaxCentavos: number | null;
  deadline: string | null;
  createdAt: string;
  author: {
    id: string;
    fullName: string;
    courseOrDept: string;
    trustScore: number;
    avatarUrl: string | null;
    bio: string | null;
  };
  category: { id: string; name: string; slug: string };
  media: { url: string; kind: string; order: number }[];
  comments: {
    id: string;
    body: string;
    isProposal: boolean;
    priceCentavos: number | null;
    etaDays: number | null;
    listingId: string | null;
    attachments: string[] | null;
    likedBy: string[] | null;
    createdAt: string;
    author: {
      id: string;
      fullName: string;
      courseOrDept: string;
      trustScore: number;
      avatarUrl: string | null;
    };
    listing: { id: string; title: string; priceCentavos: number } | null;
    replies: {
      id: string;
      body: string;
      createdAt: string;
      author: { id: string; fullName: string; trustScore: number; avatarUrl: string | null };
    }[];
  }[];
}

const STATUS_COLORS = {
  OPEN: 'bg-[#dcfce7] text-[#15803d]',
  AWARDED: 'bg-blue-100 text-blue-800',
  CLOSED: 'bg-gray-100 text-gray-700',
};

export default function NeedDetailPage() {
  const params = useParams();
  const { data: session } = useSession();
  const needId = params.id as string;

  const [need, setNeed] = useState<NeedThread | null>(null);
  const [viewer, setViewer] = useState<{ isAuthor: boolean; canAward: boolean }>({
    isAuthor: false,
    canAward: false,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [showProposalForm, setShowProposalForm] = useState(false);
  const [closing, setClosing] = useState(false);
  const [proposalData, setProposalData] = useState({
    body: '',
    priceCentavos: '',
    etaDays: '',
    listingId: '',
  });

  useEffect(() => {
    fetchNeed();
  }, [needId]);

  const fetchNeed = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/needs/${needId}`);
      if (res.ok) {
        const data = await res.json();
        setNeed(data.need);
        setViewer({ isAuthor: !!data.isAuthor, canAward: !!data.canAward });
      } else if (res.status === 404) {
        setError('Need not found');
      } else {
        const err = await res.json();
        setError(err.error || 'Failed to load need');
      }
    } catch (e) {
      console.error('Need fetch error:', e);
      setError('Failed to load need');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitProposal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!proposalData.body.trim()) return;
    setSending(true);
    try {
      const res = await fetch(`/api/needs/${needId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          body: proposalData.body,
          priceCentavos: proposalData.priceCentavos ? parseInt(proposalData.priceCentavos) : undefined,
          etaDays: proposalData.etaDays ? parseInt(proposalData.etaDays) : undefined,
          listingId: proposalData.listingId || undefined,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setNeed(prev => prev ? { ...prev, comments: [...prev.comments, data.comment] } : null);
        setProposalData({ body: '', priceCentavos: '', etaDays: '', listingId: '' });
        setShowProposalForm(false);
      } else {
        const err = await res.json();
        alert(err.error || 'Failed to post proposal');
      }
    } catch (e) {
      console.error('Proposal error:', e);
    } finally {
      setSending(false);
    }
  };

  const handleLike = async (commentId: string) => {
    try {
      const res = await fetch(`/api/needs/${needId}/comments/${commentId}/like`, {
        method: 'POST',
      });
      const data = await res.json().catch(() => ({}) as { error?: string });
      if (!res.ok) {
        alert(data.error || 'Failed to like proposal');
        return;
      }
      setNeed((prev) =>
        prev
          ? {
              ...prev,
              comments: prev.comments.map((c) =>
                c.id === commentId ? { ...c, likedBy: data.likedBy } : c
              ),
            }
          : prev
      );
    } catch (e) {
      console.error('Like error:', e);
    }
  };

  const handleCloseNeed = async () => {
    if (
      !confirm(
        'Close this proposal? Nobody will be able to submit new proposals or comments afterwards.'
      )
    ) return;

    setClosing(true);
    try {
      const res = await fetch(`/api/needs/${needId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'CLOSED' }),
      });
      const data = await res.json().catch(() => ({}) as { error?: string });
      if (!res.ok) {
        alert(data.error || 'Failed to close proposal');
        return;
      }
      setNeed((prev) => (prev ? { ...prev, status: 'CLOSED' } : prev));
      setViewer((v) => ({ ...v, canAward: false }));
      setShowProposalForm(false);
    } catch (e) {
      console.error('Close need error:', e);
      alert('Failed to close proposal');
    } finally {
      setClosing(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f5faf6] flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-[#16a34a]" />
      </div>
    );
  }

  if (error || !need) {
    return (
      <div className="min-h-screen bg-[#f5faf6] flex items-center justify-center px-4">
        <div className="text-center space-y-4 max-w-md">
          <MessageSquare className="w-16 h-16 text-rose-500 mx-auto" />
          <h1 className="font-display text-xl font-bold text-[#0c1f13]">{error || 'Need not found'}</h1>
          <Link
            href="/needs"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#16a34a] text-white font-semibold text-sm hover:bg-[#15803d] shadow-sm transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Needs Board
          </Link>
        </div>
      </div>
    );
  }

  const isAuthor = viewer.isAuthor || (!!session?.user && (session.user as any).id === need.author.id);
  const proposals = need.comments.filter(c => c.isProposal);

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  };

  const timeAgo = (dateStr: string) => {
    const diff = Date.now() - new Date(dateStr).getTime();
    if (diff < 60_000) return 'Just now';
    if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m ago`;
    if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}h ago`;
    if (diff < 604_800_000) return `${Math.floor(diff / 86_400_000)}d ago`;
    return new Date(dateStr).toLocaleDateString('en-PH', { month: 'short', day: 'numeric' });
  };

  return (
    <div className="min-h-screen bg-[#f5faf6] px-4 py-6 sm:py-8">
      <div className="max-w-3xl mx-auto">
        {/* Header */}
        <div className="mb-5 flex items-start gap-3">
          <Link
            href="/needs"
            aria-label="Back to Needs Board"
            className="mt-0.5 p-2 shrink-0 text-[#4b7a5e] hover:text-[#15803d] rounded-xl hover:bg-[#f0fdf4] transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div className="min-w-0">
            <span className="font-mono-data text-[11px] uppercase tracking-wider text-[#15803d] font-bold">
              Interactive Community Board
            </span>
            <h1 className="font-display text-xl sm:text-2xl lg:text-3xl font-black text-[#0c1f13] leading-tight break-words">
              {need.title}
            </h1>
          </div>
        </div>

        {/* Status & Category */}
        <div className="mb-5 flex flex-wrap items-center gap-2">
          <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${STATUS_COLORS[need.status as keyof typeof STATUS_COLORS] || 'bg-gray-100 text-gray-700'}`}>
            {need.status}
          </span>
          <Link
            href={`/needs?category=${encodeURIComponent(need.category.name)}`}
            className="px-2.5 py-1 rounded-full bg-[#dcfce7] text-[#15803d] text-[10px] font-bold uppercase tracking-wider hover:bg-[#bbf7d0] transition-colors"
          >
            {need.category.name}
          </Link>
          {need.deadline && (
            <span className="px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 text-[10px] font-bold flex items-center gap-1">
              <Calendar className="w-3 h-3" />
              Deadline: {new Date(need.deadline).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' })}
            </span>
          )}
          {viewer.isAuthor && need.status === 'OPEN' && (
            <button
              type="button"
              onClick={handleCloseNeed}
              disabled={closing}
              className="ml-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-rose-300 text-rose-600 text-xs font-semibold hover:bg-rose-50 transition-colors disabled:opacity-60"
            >
              <XCircle className="w-3.5 h-3.5" />
              {closing ? 'Closing…' : 'Close Proposal'}
            </button>
          )}
        </div>

        {need.status === 'CLOSED' && (
          <div className="mb-5 flex items-start gap-2 p-3 rounded-xl bg-gray-100 border border-gray-200 text-xs text-gray-700">
            <XCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              <strong className="font-semibold">This proposal is closed.</strong> The creator has closed it, so new proposals and comments are no longer accepted.
            </span>
          </div>
        )}

        {/* Author Card */}
        <div className="mb-6 p-4 sm:p-5 rounded-2xl bg-white border border-[#bbf7d0] shadow-sm">
          <div className="flex items-center gap-3 sm:gap-4">
            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-gradient-to-br from-[#16a34a] to-[#14532d] text-white font-bold text-base sm:text-lg flex items-center justify-center font-mono-data shrink-0 shadow-inner overflow-hidden">
              <SafeAvatarImage
                src={need.author.avatarUrl}
                userId={need.author.id}
                className="w-full h-full object-cover"
                fallback={<span>{need.author.fullName.split(' ').map(n => n[0]).join('').slice(0, 2)}</span>}
              />
            </div>
            <div className="flex-1 min-w-0">
              <Link href={`/profile/${need.author.id}`} className="font-semibold text-sm sm:text-base text-[#0c1f13] hover:text-[#15803d] transition-colors block truncate">
                {need.author.fullName}
              </Link>
              <p className="text-xs sm:text-sm text-[#4b7a5e] truncate">{need.author.courseOrDept}</p>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-1.5">
                <span className="flex items-center gap-1 font-mono-data text-[10px] font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full">
                  <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                  {(need.author.trustScore ?? 0).toFixed(1)}
                </span>
                <span className="flex items-center gap-1 text-[10px] text-[#4b7a5e]">
                  <ShieldCheck className="w-3 h-3 text-[#16a34a]" />
                  Verified
                </span>
                <span className="text-[10px] text-[#4b7a5e] font-mono-data">
                  Posted {new Date(need.createdAt).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' })}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Media */}
        {need.media.length > 0 && (
          <div className="mb-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {need.media.map((media, idx) => (
                <Link key={idx} href={media.url} target="_blank" rel="noopener noreferrer" className="block">
                  <div className="relative aspect-square rounded-xl overflow-hidden bg-gray-100">
                    {media.kind === 'VIDEO' ? (
                      <video src={media.url} className="w-full h-full object-cover" muted />
                    ) : (
                      <img src={media.url} alt={`Media ${idx + 1}`} className="w-full h-full object-cover" />
                    )}
                    {media.kind === 'VIDEO' && (
                      <div className="absolute inset-0 flex items-center justify-center bg-black/30">
                        <MessageSquare className="w-8 h-8 text-white" />
                      </div>
                    )}
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* Description */}
        <div className="mb-6 bg-white rounded-2xl border border-[#bbf7d0] p-6">
          <h2 className="font-display text-lg font-bold text-[#0c1f13] mb-4">Description</h2>
          <div className="prose prose-sm max-w-none text-[#4b7a5e] whitespace-pre-wrap">
            {need.body}
          </div>
          {(need.budgetMinCentavos != null || need.budgetMaxCentavos != null) && (
            <div className="mt-4 p-3 rounded-xl bg-amber-50 border border-amber-200 flex items-center gap-2">
              <DollarSign className="w-5 h-5 text-amber-600 shrink-0" />
              <div className="text-sm text-amber-800">
                <strong className="font-semibold">Budget: </strong>
                {need.budgetMinCentavos != null && need.budgetMaxCentavos != null
                  ? need.budgetMinCentavos === need.budgetMaxCentavos
                    ? `₱${(need.budgetMinCentavos / 100).toLocaleString()}`
                    : `₱${(need.budgetMinCentavos / 100).toLocaleString()} – ₱${(need.budgetMaxCentavos / 100).toLocaleString()}`
                  : need.budgetMinCentavos != null
                    ? `₱${(need.budgetMinCentavos / 100).toLocaleString()}`
                    : `Up to ₱${(need.budgetMaxCentavos! / 100).toLocaleString()}`}
              </div>
            </div>
          )}
        </div>

        {/* Proposals Section */}
        <div className="mb-6">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <h2 className="font-display text-lg font-bold text-[#0c1f13] flex items-center gap-2">
                <Award className="w-5 h-5 text-[#15803d]" />
                Proposals
                <span className="px-2 py-0.5 rounded-full bg-[#dcfce7] text-[#15803d] font-mono-data text-[11px]">
                  {proposals.length}
                </span>
              </h2>
              {!isAuthor && !!session?.user && need.status === 'OPEN' && (
                <button
                  onClick={() => setShowProposalForm(!showProposalForm)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#15803d] text-white text-xs font-semibold hover:bg-[#14532d] shadow-sm transition-colors"
                >
                  {showProposalForm ? <X className="w-3.5 h-3.5" /> : <Award className="w-3.5 h-3.5" />}
                  {showProposalForm ? 'Cancel' : 'Submit Proposal'}
                </button>
              )}
            </div>

            {showProposalForm && (
              <form onSubmit={handleSubmitProposal} className="bg-white rounded-2xl border border-[#bbf7d0] p-4 space-y-3 animate-in fade-in-0">
                <div>
                  <label className="block text-sm font-medium text-[#0c1f13] mb-1.5">Your Proposal</label>
                  <textarea
                    value={proposalData.body}
                    onChange={e => setProposalData({ ...proposalData, body: e.target.value })}
                    rows={3}
                    placeholder="Explain how you can help, what you'll provide, your experience, etc."
                    className="w-full px-4 py-2.5 rounded-xl border border-[#bbf7d0] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:border-[#16a34a] resize-none"
                    required
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-sm font-medium text-[#0c1f13] mb-1.5">Price (₱)</label>
                    <input
                      type="number"
                      value={proposalData.priceCentavos}
                      onChange={e => setProposalData({ ...proposalData, priceCentavos: e.target.value })}
                      placeholder="0"
                      className="w-full px-4 py-2.5 rounded-xl border border-[#bbf7d0] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:border-[#16a34a]"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-[#0c1f13] mb-1.5">Turnaround (days)</label>
                    <input
                      type="number"
                      value={proposalData.etaDays}
                      onChange={e => setProposalData({ ...proposalData, etaDays: e.target.value })}
                      placeholder="1"
                      min="1"
                      className="w-full px-4 py-2.5 rounded-xl border border-[#bbf7d0] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:border-[#16a34a]"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-[#0c1f13] mb-1.5">Link to Listing (optional)</label>
                    <input
                      type="text"
                      value={proposalData.listingId}
                      onChange={e => setProposalData({ ...proposalData, listingId: e.target.value })}
                      placeholder="Paste listing ID or URL"
                      className="w-full px-4 py-2.5 rounded-xl border border-[#bbf7d0] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#16a34a]/30 focus:border-[#16a34a]"
                    />
                  </div>
                </div>
                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => { setShowProposalForm(false); setProposalData({ body: '', priceCentavos: '', etaDays: '', listingId: '' }); }}
                    className="px-4 py-2 rounded-xl border border-[#bbf7d0] text-[#4b7a5e] font-semibold text-sm hover:border-[#16a34a] hover:text-[#16a34a] transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={sending || !proposalData.body.trim()}
                    className="flex-1 px-4 py-2.5 rounded-xl bg-[#16a34a] text-white font-semibold text-sm hover:bg-[#15803d] transition-colors disabled:opacity-50"
                  >
                    {sending ? <Loader2 className="w-4 h-4 animate-spin mx-auto" /> : 'Submit Proposal'}
                  </button>
                </div>
              </form>
            )}

            {proposals.length === 0 && !showProposalForm && (
              <div className="rounded-2xl border border-dashed border-[#bbf7d0] bg-white/60 text-center px-4 py-10 text-[#4b7a5e]">
                <span className="inline-grid place-items-center w-12 h-12 rounded-full bg-[#f0fdf4] mb-3">
                  <Award className="w-6 h-6 text-[#15803d]" />
                </span>
                <p className="font-semibold text-[#0c1f13]">No proposals yet</p>
                <p className="text-sm mt-1">
                  {isAuthor
                    ? 'Proposals from other students will appear here.'
                    : 'Be the first to submit a proposal!'}
                </p>
              </div>
            )}

            {proposals.length > 0 && (
              <div className="space-y-3">
                {proposals.map((proposal) => (
                  <div
                    key={proposal.id}
                    className="p-4 sm:p-5 rounded-2xl bg-white border border-[#bbf7d0] shadow-sm hover:border-[#16a34a]/60 hover:shadow-md transition-all"
                  >
                    <div className="flex items-start gap-3">
                      <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-gradient-to-br from-[#16a34a] to-[#14532d] text-white font-bold text-xs flex items-center justify-center font-mono-data shrink-0 overflow-hidden">
                        <SafeAvatarImage
                          src={proposal.author.avatarUrl}
                          userId={proposal.author.id}
                          className="w-full h-full object-cover"
                          fallback={<span>{proposal.author.fullName.split(' ').map(n => n[0]).join('').slice(0, 2)}</span>}
                        />
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <Link
                            href={`/profile/${proposal.author.id}`}
                            className="font-semibold text-sm text-[#0c1f13] hover:text-[#15803d] transition-colors truncate"
                          >
                            {proposal.author.fullName}
                          </Link>
                          <span className="flex items-center gap-1 font-mono-data text-[10px] font-semibold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded-full shrink-0">
                            <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                            {(proposal.author.trustScore ?? 0).toFixed(1)}
                          </span>
                          <span
                            className="text-[10px] text-[#4b7a5e] font-mono-data shrink-0"
                            title={formatDate(proposal.createdAt)}
                          >
                            {timeAgo(proposal.createdAt)}
                          </span>
                        </div>

                        <p className="text-sm text-[#4b7a5e] mt-2 whitespace-pre-wrap break-words">
                          {proposal.body}
                        </p>

                        <div className="flex flex-wrap items-center gap-2 mt-3">
                          {proposal.priceCentavos != null && (
                            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#f0fdf4] font-mono-data text-xs font-bold text-[#15803d]">
                              <DollarSign className="w-3.5 h-3.5" />
                              ₱{(proposal.priceCentavos / 100).toLocaleString()}
                            </span>
                          )}
                          {proposal.etaDays != null && (
                            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#f5faf6] text-xs text-[#4b7a5e]">
                              <Clock className="w-3.5 h-3.5" />
                              {proposal.etaDays} day{proposal.etaDays === 1 ? '' : 's'}
                            </span>
                          )}
                          {proposal.listing && (
                            <Link
                              href={`/marketplace/${proposal.listing.id}`}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-blue-50 text-blue-700 text-xs font-semibold hover:bg-blue-100 transition-colors max-w-full"
                            >
                              <span className="truncate">Listing: {proposal.listing.title}</span>
                            </Link>
                          )}
                        </div>
                      </div>

                      {!!session?.user && (
                        <button
                          type="button"
                          onClick={() => handleLike(proposal.id)}
                          className={`shrink-0 inline-flex items-center gap-1 px-3 py-2 rounded-xl border text-xs font-semibold transition-colors ${
                            (proposal.likedBy || []).includes((session.user as any).id)
                              ? 'bg-rose-50 border-rose-300 text-rose-600'
                              : 'border-[#bbf7d0] text-[#4b7a5e] hover:border-rose-300 hover:text-rose-600'
                          }`}
                          title="Like this proposal"
                        >
                          <Heart
                            className={`w-3.5 h-3.5 ${(proposal.likedBy || []).includes((session.user as any).id) ? 'fill-rose-500 text-rose-500' : ''}`}
                          />
                          <span>{(proposal.likedBy || []).length}</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {need.status !== 'OPEN' && proposals.length > 0 && (
              <p className="mt-3 text-xs text-[#4b7a5e]">
                This need is {need.status.toLowerCase()}, so proposals are closed.
              </p>
            )}
        </div>

      </div>
    </div>
  );
}
