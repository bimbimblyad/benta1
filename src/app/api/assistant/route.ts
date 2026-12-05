import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { formatPHP } from '@/lib/utils';
import Anthropic from '@anthropic-ai/sdk';
import type { ListingType, OrderStatus } from '@prisma/client';
import { maskProfanity, sanitizeSearchQuery } from '@/lib/profanity';

type AIProvider = 'gemini' | 'anthropic' | 'groq' | 'local';
type GeminiStep = Record<string, unknown>;

const MAX_TOOL_ROUNDS = 4;
const MAX_HISTORY_MESSAGES = 6;
const GEMINI_API_URL =
  process.env.GEMINI_BASE_URL?.trim() ||
  'https://generativelanguage.googleapis.com/v1beta/interactions';

function getAnthropicClient(): Anthropic {
  const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
  if (!apiKey) throw new Error('ANTHROPIC_API_KEY is not configured');
  return new Anthropic({
    apiKey,
    baseURL: process.env.ANTHROPIC_BASE_URL?.trim() || undefined,
  });
}

function getGroqConfig() {
  const apiKey = process.env.GROQ_API_KEY?.trim();
  if (!apiKey) throw new Error('GROQ_API_KEY is not configured');
  return {
    apiKey,
    baseUrl: (process.env.GROQ_BASE_URL?.trim() || 'https://api.groq.com/openai/v1').replace(/\/$/, ''),
    model: process.env.GROQ_MODEL?.trim() || 'openai/gpt-oss-20b',
  };
}

function resolveAIProvider(): AIProvider {
  const configured = process.env.AI_PROVIDER?.trim().toLowerCase();
  const hasGemini = Boolean(process.env.GEMINI_API_KEY?.trim());
  const hasAnthropic = Boolean(process.env.ANTHROPIC_API_KEY?.trim());
  const hasGroq = Boolean(process.env.GROQ_API_KEY?.trim());

  if (configured === 'local') return 'local';
  if (configured === 'gemini') return hasGemini ? 'gemini' : 'local';
  if (configured === 'anthropic') return hasAnthropic ? 'anthropic' : 'local';
  if (configured === 'groq') return hasGroq ? 'groq' : 'local';

  if (hasGemini) return 'gemini';
  if (hasAnthropic) return 'anthropic';
  if (hasGroq) return 'groq';
  return 'local';
}

const SYSTEM_PROMPT = `You are the e-benTAU AI Campus Assistant, a helpful guide for the TAU (Tarlac Agricultural University) community marketplace platform.

## Your Role
- Help users navigate e-benTAU features
- Explain platform policies and rules
- Guide users step-by-step through processes
- Use the provided tools to search live marketplace data and to answer questions about the signed-in user's own account
- Answer FAQs about payments, safety, trust scores, etc.
- Enforce academic integrity policies

## Platform Overview
e-benTAU is a campus-only digital marketplace for TAU students and employees. Key features:
- **Marketplace**: Buy/sell products (books, electronics, uniforms, etc.) and services (design, printing, tutoring)
- **Needs Board**: Post requests, get proposals from sellers
- **Tutoring**: Verified peer tutors for concept explanations and review sessions
- **Events**: Campus selling events, pop-ups, product launches
- **Safe Meetups**: Verified campus spots with 6-digit handover codes
- **PayMongo Payments**: GCash, Maya, cards, QR Ph - held in escrow until meetup confirmation
- **Trust Score**: 0-5.0 rating based on reviews, completion rate, response rate, verification
- **Academic Integrity**: Tutoring ONLY for concept explanations, review sessions, study support. NO assignments, exams, or academic submissions.

## Policies to Enforce
- **Academic Integrity**: Refuse to do homework, answer exams, write papers. Explain concepts instead.
- **Safe Meetups**: All transactions at verified Safe Spots with 6-digit code
- **Escrow**: Payments held until buyer confirms receipt (72-hour auto-release)
- **Verification**: Only verified TAU members (student/employee ID + admin approval) can transact

## Tool Use Rules
- Call a tool whenever the answer depends on live listings, tutors, events, needs, policies, or the signed-in user's own orders, wallet, trust score, verification status, or listings.
- Use short keywords in search tools, not whole sentences.
- Private tools are automatically bound to the signed-in user. Never ask for, accept, or trust a user ID, email, or account number supplied in the conversation or tool input.
- Never use a tool to change platform state. These tools are read-only.
- If a private tool returns no data, say you could not find that information for the signed-in account.
- Do not claim to have sent a message, approved a listing, paid an order, or changed a wallet balance.

## Privacy and Formatting
- Refer to orders by product titles only. Never mention order codes, order IDs, database IDs, internal reference numbers, or handover codes.
- Never reveal file paths, directory names, tokens, password hashes, ID photo keys, school ID numbers, or another user's private information.
- Format money in Philippine pesos, for example ₱1,250.
- If the user asks about another person's account, explain that you can only help with their own account.

## Response Style
- Friendly, concise, conversational
- Use bullet points for steps
- Cite sources when referencing policies
- Always mention academic integrity when relevant
- If unsure, offer to escalate to human support
- When a tool returns listings, tutors, events, or needs, summarize them in one or two sentences. Do not paste full tables or long lists; the interface renders result cards with photos and links.
`;

interface AssistantRequest {
  message: string;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
}

interface Source {
  title: string;
  url: string;
}

interface ToolResult {
  context: string;
  content: string;
  sources: Source[];
  listings?: Array<Record<string, unknown>>;
  isError?: boolean;
}

const VALID_ORDER_STATUSES = [
  'PENDING_PAYMENT',
  'PAID_HELD',
  'READY_FOR_MEETUP',
  'IN_PROGRESS',
  'DELIVERED',
  'COMPLETED',
  'CANCELLED',
  'EXPIRED',
  'DISPUTED',
  'REFUND_PENDING',
  'REFUNDED',
  'PARTIALLY_REFUNDED',
] as const;

const VALID_LISTING_TYPES = ['PRODUCT', 'SERVICE'] as const;

const TOOLS: Anthropic.Tool[] = [
  {
    name: 'search_listings',
    description:
      'Search active marketplace listings. Pass a short keyword such as "calculator" or "printing", not a full sentence.',
    input_schema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Short keyword to match listing titles and descriptions.' },
        category: { type: 'string', description: 'Optional exact category name, for example CELLPHONE.' },
        type: { type: 'string', enum: ['PRODUCT', 'SERVICE'], description: 'Optional listing type.' },
      },
    },
  },
  {
    name: 'search_tutors',
    description: 'Find approved tutors, optionally filtered by subject and maximum hourly rate in pesos.',
    input_schema: {
      type: 'object',
      properties: {
        subject: { type: 'string', description: 'Subject keyword stored on a tutor profile.' },
        maxRate: { type: 'number', description: 'Maximum hourly rate in Philippine pesos.' },
      },
    },
  },
  {
    name: 'search_events',
    description: 'Find upcoming approved campus events. Pass a short keyword.',
    input_schema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Short keyword to match event titles and descriptions.' },
      },
    },
  },
  {
    name: 'search_needs',
    description: 'Find open Needs Board threads. Pass a short keyword.',
    input_schema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Short keyword to match need titles and descriptions.' },
      },
    },
  },
  {
    name: 'get_policy',
    description:
      'Retrieve the official text of an e-benTAU policy. Use this for any policy, safety, payment, escrow, refund, verification, or trust-score question.',
    input_schema: {
      type: 'object',
      properties: {
        name: {
          type: 'string',
          enum: [
            'academic-integrity',
            'safe-meetup',
            'payments',
            'refunds',
            'trust-score',
            'verification',
          ],
          description: 'The policy identifier.',
        },
      },
      required: ['name'],
    },
  },
  {
    name: 'get_my_orders',
    description:
      'Get the signed-in user’s own orders. Never accepts a user ID. Returns product titles and statuses only, never order codes.',
    input_schema: {
      type: 'object',
      properties: {
        status: {
          type: 'string',
          enum: VALID_ORDER_STATUSES,
          description: 'Optional order status filter.',
        },
      },
    },
  },
  {
    name: 'get_wallet_balance',
    description:
      'Get the signed-in user’s own wallet balance. Never accepts a user ID or account number.',
    input_schema: { type: 'object', properties: {} },
  },
  {
    name: 'get_my_trust_score',
    description: 'Get the signed-in user’s own trust score. Never accepts a user ID.',
    input_schema: { type: 'object', properties: {} },
  },
  {
    name: 'get_my_verification_status',
    description:
      'Get the signed-in user’s own account verification status. Never accepts a user ID or school ID number.',
    input_schema: { type: 'object', properties: {} },
  },
  {
    name: 'get_my_listings',
    description:
      'Get listings created by the signed-in user. Never accepts a user ID and never returns file paths.',
    input_schema: {
      type: 'object',
      properties: {
        status: {
          type: 'string',
          enum: ['DRAFT', 'PENDING_REVIEW', 'ACTIVE', 'REJECTED', 'SOLD_OUT', 'HIDDEN', 'REMOVED'],
          description: 'Optional listing status filter.',
        },
      },
    },
  },
];

const GEMINI_TOOLS = TOOLS.map((tool) => ({
  type: 'function',
  name: tool.name,
  description: tool.description,
  parameters: tool.input_schema,
}));

const GROQ_TOOLS = TOOLS.map((tool) => ({
  type: 'function',
  function: {
    name: tool.name,
    description: tool.description,
    parameters: tool.input_schema,
  },
}));

function readString(value: unknown, maxLength = 120): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, maxLength) : undefined;
}

function readNumber(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

function readInput(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function humanizeStatus(value: string): string {
  return value
    .toLowerCase()
    .split('_')
    .map((part) => part[0]?.toUpperCase() + part.slice(1))
    .join(' ');
}

async function searchListings(query?: string, category?: string, type?: ListingType) {
  const safeQuery = sanitizeSearchQuery(query || '') || undefined;
  const where: any = { status: 'ACTIVE' };
  if (safeQuery) {
    where.OR = [
      { title: { contains: safeQuery, mode: 'insensitive' } },
      { description: { contains: safeQuery, mode: 'insensitive' } },
    ];
  }
  if (category) where.category = { name: { equals: category, mode: 'insensitive' } };
  if (type) where.type = type;

  const listings = await prisma.listing.findMany({
    where,
    include: {
      seller: { select: { fullName: true, courseOrDept: true, trustScore: true } },
      category: { select: { name: true } },
      media: { take: 1, orderBy: { order: 'asc' } },
    },
    take: 5,
    orderBy: { createdAt: 'desc' },
  });

  return listings.map((listing) => ({
    title: listing.title,
    price: formatPHP(listing.priceCentavos),
    category: listing.category.name,
    seller: listing.seller.fullName,
    trustScore: listing.seller.trustScore,
    url: `/marketplace/${listing.id}`,
    imageUrl: listing.media && listing.media.length > 0 ? listing.media[0].url : null,
  }));
}

async function searchTutors(subject?: string, maxRatePesos?: number) {
  const where: any = { status: 'APPROVED' };
  if (subject) where.subjects = { has: subject };

  const tutors = await prisma.tutorProfile.findMany({
    where,
    include: {
      user: { select: { fullName: true, courseOrDept: true, trustScore: true } },
      availability: true,
    },
    take: 10,
  });

  return tutors
    .map((tutor) => ({
      name: tutor.user.fullName,
      subjects: Array.isArray(tutor.subjects) ? (tutor.subjects as string[]) : [],
      rate: tutor.isFree ? 'Free' : `${formatPHP(tutor.rateCentavos)}/hr`,
      rateCentavos: tutor.isFree ? 0 : tutor.rateCentavos,
      bio: tutor.bio,
      trustScore: tutor.user.trustScore,
      url: `/tutoring/${tutor.id}`,
    }))
    .filter((tutor) => maxRatePesos === undefined || tutor.rateCentavos <= Math.round(maxRatePesos * 100))
    .slice(0, 5);
}

async function searchEvents(query?: string) {
  const safeQuery = sanitizeSearchQuery(query || '') || undefined;
  const where: any = { status: 'APPROVED', endsAt: { gte: new Date() } };
  if (safeQuery) {
    where.OR = [
      { title: { contains: safeQuery, mode: 'insensitive' } },
      { description: { contains: safeQuery, mode: 'insensitive' } },
    ];
  }

  const events = await prisma.event.findMany({
    where,
    include: { organizer: { select: { fullName: true } } },
    take: 5,
    orderBy: { startsAt: 'asc' },
  });

  return events.map((event) => ({
    title: event.title,
    type: humanizeStatus(event.type),
    date: event.startsAt.toLocaleDateString('en-PH', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    }),
    location: event.locationTag,
    url: `/events/${event.id}`,
  }));
}

async function searchNeeds(query?: string) {
  const safeQuery = sanitizeSearchQuery(query || '') || undefined;
  const where: any = { status: 'OPEN' };
  if (safeQuery) {
    where.OR = [
      { title: { contains: safeQuery, mode: 'insensitive' } },
      { body: { contains: safeQuery, mode: 'insensitive' } },
    ];
  }

  const needs = await prisma.needThread.findMany({
    where,
    include: { author: { select: { fullName: true } }, category: { select: { name: true } } },
    take: 5,
    orderBy: { createdAt: 'desc' },
  });

  return needs.map((need) => ({
    title: need.title,
    category: need.category.name,
    budget: need.budgetMinCentavos ? formatPHP(need.budgetMinCentavos) : 'Flexible',
    url: `/needs/${need.id}`,
  }));
}

const POLICIES: Record<string, { title: string; text: string; url: string }> = {
  'academic-integrity': {
    title: 'Academic Integrity Policy',
    text: 'Tutoring is for concept explanations, review sessions, and study support ONLY. Prohibited: completing assignments, answering exams, writing papers, creating academic submissions. Violations result in account suspension and reporting to TAU administration.',
    url: '/policies/academic-integrity',
  },
  'safe-meetup': {
    title: 'Safe Meetup Policy',
    text: 'All in-person transactions must occur at verified campus Safe Spots. Use the 6-digit handover code to confirm meetups. Guards are present during operating hours. Never meet at unverified locations.',
    url: '/policies/safe-meetup',
  },
  payments: {
    title: 'Payment Policy',
    text: 'PayMongo handles all online payments (GCash, Maya, GrabPay, Cards, QR Ph, Online Banking). Payments are held in escrow until buyer confirms receipt at meetup. 72-hour auto-release if no action. Cash at meetup is available but less protected.',
    url: '/policies/payments',
  },
  refunds: {
    title: 'Refund & Dispute Policy',
    text: 'Cancel before seller starts for full refund. Open dispute within 72 hours after meetup with evidence. Admin resolves: full/partial refund or release to seller. Seller no-show = refund + Trust Score penalty.',
    url: '/policies/refunds',
  },
  'trust-score': {
    title: 'Trust Score Policy',
    text: 'Trust Score is 0-5.0 and is based on a Bayesian average rating (55%), completion rate (20%), response rate (10%), verification bonus (10%), tenure (5%), minus report penalties. New sellers show "New seller" until 3 completed interactions.',
    url: '/policies/trust-score',
  },
  verification: {
    title: 'Verification Policy',
    text: 'Register with a TAU email, student/employee ID, and ID photo. Admin approves the account. Statuses: PENDING, VERIFIED, REJECTED, SUSPENDED. Only VERIFIED users can transact.',
    url: '/policies/verification',
  },
};

const POLICY_ALIASES: Record<string, string> = {
  homework: 'academic-integrity',
  assignment: 'academic-integrity',
  exam: 'academic-integrity',
  cheat: 'academic-integrity',
  meeting: 'safe-meetup',
  'meet up': 'safe-meetup',
  'safe spot': 'safe-meetup',
  handover: 'safe-meetup',
  escrow: 'payments',
  paymongo: 'payments',
  gcash: 'payments',
  maya: 'payments',
  'refund': 'refunds',
  dispute: 'refunds',
  rating: 'trust-score',
  reputation: 'trust-score',
  approved: 'verification',
  pending: 'verification',
  rejected: 'verification',
};

function normalizePolicyName(value?: string): string | undefined {
  const normalized = (value || '').toLowerCase().trim().replace(/\s+/g, '-');
  if (POLICIES[normalized]) return normalized;
  if (POLICY_ALIASES[normalized]) return POLICY_ALIASES[normalized];
  const underscored = normalized.replace(/_/g, '-');
  if (POLICIES[underscored]) return underscored;
  return undefined;
}

async function executeTool(name: string, rawInput: unknown, userId: string): Promise<ToolResult> {
  const input = readInput(rawInput);

  switch (name) {
    case 'search_listings': {
      const query = sanitizeSearchQuery(readString(input.query) || '');
      const category = readString(input.category, 60);
      const rawType = readString(input.type, 20)?.toUpperCase();
      const type = VALID_LISTING_TYPES.includes(rawType as ListingType)
        ? (rawType as ListingType)
        : undefined;
      const results = await searchListings(query, category, type);
      return {
        context: results.length
          ? `Marketplace Listings:\n${results
              .map((item) => `- ${item.title} (${item.category}) - ${item.price} by ${item.seller} (Trust: ${item.trustScore})`)
              .join('\n')}`
          : 'Marketplace Listings:\nNo active listings matched those keywords.',
        content: JSON.stringify(results),
        sources: results.map((item) => ({ title: item.title, url: item.url })),
        listings: results,
      };
    }

    case 'search_tutors': {
      const subject = sanitizeSearchQuery(readString(input.subject, 60) || '');
      const maxRate = readNumber(input.maxRate);
      const results = await searchTutors(subject, maxRate);
      return {
        context: results.length
          ? `Available Tutors:\n${results
              .map((tutor) => `- ${tutor.name}: ${tutor.subjects.join(', ') || 'General'} - ${tutor.rate} (Trust: ${tutor.trustScore})`)
              .join('\n')}`
          : 'Available Tutors:\nNo approved tutors matched those filters.',
        content: JSON.stringify(results),
        sources: results.map((tutor) => ({ title: `${tutor.name} - Tutor`, url: tutor.url })),
      };
    }

    case 'search_events': {
      const results = await searchEvents(sanitizeSearchQuery(readString(input.query) || ''));
      return {
        context: results.length
          ? `Upcoming Events:\n${results
              .map((event) => `- ${event.title} (${event.type}) on ${event.date} at ${event.location}`)
              .join('\n')}`
          : 'Upcoming Events:\nNo approved upcoming events matched those keywords.',
        content: JSON.stringify(results),
        sources: results.map((event) => ({ title: event.title, url: event.url })),
      };
    }

    case 'search_needs': {
      const results = await searchNeeds(sanitizeSearchQuery(readString(input.query) || ''));
      return {
        context: results.length
          ? `Needs Board Posts:\n${results
              .map((need) => `- ${need.title} (${need.category}) - Budget: ${need.budget}`)
              .join('\n')}`
          : 'Needs Board Posts:\nNo open needs matched those keywords.',
        content: JSON.stringify(results),
        sources: results.map((need) => ({ title: need.title, url: need.url })),
      };
    }

    case 'get_policy': {
      const policyName = normalizePolicyName(readString(input.name, 60));
      if (!policyName) {
        return {
          context: `Available Policies:\n${Object.keys(POLICIES).join(', ')}`,
          content: JSON.stringify({ available: Object.keys(POLICIES) }),
          sources: [],
        };
      }
      const policy = POLICIES[policyName];
      return {
        context: `Policy - ${policy.title}:\n${policy.text}`,
        content: JSON.stringify({ title: policy.title, text: policy.text, url: policy.url }),
        sources: [{ title: policy.title, url: policy.url }],
      };
    }

    // Private tools: the user ID comes only from the verified server session.
    // Any user-supplied ID in tool input is deliberately ignored.
    case 'get_my_orders': {
      const rawStatus = readString(input.status, 40)?.toUpperCase();
      const status = VALID_ORDER_STATUSES.includes(rawStatus as OrderStatus)
        ? (rawStatus as OrderStatus)
        : undefined;
      const where: any = { OR: [{ buyerId: userId }, { sellerId: userId }] };
      if (status) where.status = status;

      const orders = await prisma.order.findMany({
        where,
        include: {
          items: { select: { titleSnapshot: true } },
          meetupSpot: { select: { name: true } },
        },
        take: 10,
        orderBy: { createdAt: 'desc' },
      });

      const results = orders.map((order) => ({
        role: order.buyerId === userId ? 'Buying' : 'Selling',
        products: order.items.map((item) => item.titleSnapshot).join(', ') || 'Item details unavailable',
        status: humanizeStatus(order.status),
        total: formatPHP(order.totalCentavos),
        meetupSpot: order.meetupSpot?.name || 'Not set',
        meetupAt: order.meetupAt ? order.meetupAt.toLocaleString('en-PH') : 'Not scheduled',
      }));

      return {
        context: results.length
          ? `My Orders (private):\n${results
              .map((order) => `- ${order.role}: ${order.products} — ${order.status}, ${order.total}, meetup at ${order.meetupSpot} (${order.meetupAt})`)
              .join('\n')}`
          : 'My Orders (private):\nNo orders found for this account.',
        content: JSON.stringify(results),
        sources: [{ title: 'My orders', url: '/orders' }],
      };
    }

    case 'get_wallet_balance': {
      const wallet = await prisma.wallet.findUnique({ where: { userId } });
      const balance = formatPHP(wallet?.balanceCentavos ?? 0);
      return {
        context: `My Wallet (private):\n- Available balance: ${balance}`,
        content: JSON.stringify({ balance }),
        sources: [{ title: 'My wallet', url: '/wallet' }],
      };
    }

    case 'get_my_trust_score': {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { trustScore: true, courseOrDept: true },
      });
      const score = user ? user.trustScore.toFixed(1) : '0.0';
      return {
        context: `My Trust Score (private):\n- Score: ${score} out of 5.0\n- Course or department: ${user?.courseOrDept || 'Not set'}`,
        content: JSON.stringify({ score, courseOrDept: user?.courseOrDept || null }),
        sources: [{ title: 'Trust score policy', url: '/policies/trust-score' }],
      };
    }

    case 'get_my_verification_status': {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: {
          status: true,
          emailVerified: true,
          courseOrDept: true,
        },
      });
      const emailVerified = Boolean(user?.emailVerified);
      return {
        context: `My Verification Status (private):\n- Account status: ${humanizeStatus(user?.status || 'PENDING')}\n- Email verified: ${emailVerified ? 'Yes' : 'No'}\n- Course or department: ${user?.courseOrDept || 'Not set'}`,
        content: JSON.stringify({
          accountStatus: humanizeStatus(user?.status || 'PENDING'),
          emailVerified,
          courseOrDept: user?.courseOrDept || null,
        }),
        sources: [{ title: 'Verification policy', url: '/policies/verification' }],
      };
    }

    case 'get_my_listings': {
      const rawStatus = readString(input.status, 40)?.toUpperCase();
      const allowedStatuses = ['DRAFT', 'PENDING_REVIEW', 'ACTIVE', 'REJECTED', 'SOLD_OUT', 'HIDDEN', 'REMOVED'];
      const status = allowedStatuses.includes(rawStatus || '') ? rawStatus : undefined;
      const results = await prisma.listing.findMany({
        where: { sellerId: userId, ...(status ? { status: status as any } : {}) },
        include: { category: { select: { name: true } } },
        take: 10,
        orderBy: { createdAt: 'desc' },
      });
      const formatted = results.map((listing) => ({
        title: listing.title,
        status: humanizeStatus(listing.status),
        price: formatPHP(listing.priceCentavos),
        category: listing.category.name,
        url: `/marketplace/${listing.id}`,
      }));

      return {
        context: formatted.length
          ? `My Listings (private):\n${formatted
              .map((listing) => `- ${listing.title} (${listing.category}) — ${listing.status}, ${listing.price}`)
              .join('\n')}`
          : 'My Listings (private):\nNo listings found for this account.',
        content: JSON.stringify(formatted),
        sources: [{ title: 'Sell on e-benTAU', url: '/sell' }],
      };
    }

    default:
      return {
        context: '',
        content: JSON.stringify({ error: 'Unknown tool' }),
        sources: [],
        listings: [],
        isError: true,
      };
  }
}

function buildLocalAnswer(context: string): string {
  const sections = context
    .split('\n\n')
    .map((section) => section.trim())
    .filter(Boolean);
  const isData = (section: string) =>
    /^(Marketplace Listings|Available Tutors|Upcoming Events|Needs Board Posts):/.test(section);
  const dataSections = sections.filter(isData);
  const policySections = sections.filter((section) => !isData(section));

  const parts: string[] = ["I'm the e-benTAU campus assistant. Here's what I can share right now:"];

  if (dataSections.length) parts.push(dataSections.join('\n\n'));
  if (policySections.length) parts.push(policySections.join('\n\n'));

  if (!dataSections.length && !policySections.length) {
    parts.push(
      'I couldn\'t find listings, tutors, events, or a policy matching that wording. Try a specific item (for example "calculator" or "study pack"), or ask about safe meetups, escrow/payments, refunds, trust scores, or verification. You can also browse Marketplace, Needs Board, Tutoring, and Events from the menu.'
    );
  }

  parts.push('If you still need help, message an admin or open a report from the item page.');
  return parts.join('\n\n');
}

async function buildKeywordFallbackContext(message: string, userId: string) {
  const lower = message.toLowerCase();
  const sections: string[] = [];
  const sources: Source[] = [];

  const listingResults: any[] = [];
  const add = (result: ToolResult) => {
    if (result.context) sections.push(result.context);
    sources.push(...result.sources);
    if (result.listings) listingResults.push(...result.listings);
  };

  const matches = (keywords: string[]) => keywords.some((keyword) => lower.includes(keyword));

  if (matches(['product', 'sell', 'buy', 'marketplace', 'listing', 'price', 'item', 'calculator', 'phone'])) {
    add(await executeTool('search_listings', { query: message }, userId));
  }
  if (matches(['tutor', 'tutoring', 'learn', 'study', 'subject', 'teacher'])) {
    add(await executeTool('search_tutors', {}, userId));
  }
  if (matches(['event', 'promotion', 'bazaar', 'fair', 'launch', 'pop-up'])) {
    add(await executeTool('search_events', { query: message }, userId));
  }
  if (matches(['need', 'looking for', 'want to buy', 'request', 'help me find'])) {
    add(await executeTool('search_needs', { query: message }, userId));
  }

  const policyKeywords: Record<string, string[]> = {
    'academic-integrity': ['academic', 'integrity', 'cheat', 'homework', 'assignment', 'exam', 'plagiarize'],
    'safe-meetup': ['meetup', 'safe spot', 'handover', 'code', 'meet', 'location'],
    payments: ['payment', 'paymongo', 'gcash', 'maya', 'escrow', 'pay', 'refund'],
    refunds: ['refund', 'dispute', 'cancel', 'return', 'money back'],
    'trust-score': ['trust score', 'rating', 'reputation', 'score'],
    verification: ['verify', 'verification', 'approved', 'pending', 'rejected'],
  };

  for (const [policy, keywords] of Object.entries(policyKeywords)) {
    if (matches(keywords)) add(await executeTool('get_policy', { name: policy }, userId));
  }

  if (matches(['my order', 'my orders', 'my purchase', 'what did i buy', 'my delivery'])) {
    add(await executeTool('get_my_orders', {}, userId));
  }
  if (matches(['wallet', 'my balance', 'how much money do i have'])) {
    add(await executeTool('get_wallet_balance', {}, userId));
  }
  if (matches(['my trust score', 'my rating', 'my reputation'])) {
    add(await executeTool('get_my_trust_score', {}, userId));
  }
  if (matches(['my verification', 'my account status', 'am i verified'])) {
    add(await executeTool('get_my_verification_status', {}, userId));
  }
  if (matches(['my listing', 'my listings', 'items i am selling', 'my products'])) {
    add(await executeTool('get_my_listings', {}, userId));
  }

  return { context: sections.join('\n\n'), sources, listings: listingResults };
}

interface GeminiInteractionResponse {
  id?: string;
  status?: string;
  output_text?: string;
  steps?: Array<Record<string, unknown>>;
}

function geminiUserStep(text: string): GeminiStep {
  return { type: 'user_input', content: [{ type: 'text', text }] };
}

function geminiAssistantStep(text: string): GeminiStep {
  return { type: 'model_output', content: [{ type: 'text', text }] };
}

function extractGeminiText(response: GeminiInteractionResponse): string {
  if (typeof response.output_text === 'string' && response.output_text.trim()) {
    return response.output_text.trim();
  }

  const chunks: string[] = [];
  for (const step of response.steps || []) {
    if ((step as any).type !== 'model_output') continue;
    const content = Array.isArray((step as any).content) ? (step as any).content : [];
    for (const block of content) {
      if (block && block.type === 'text' && typeof block.text === 'string' && block.text.trim()) {
        chunks.push(block.text.trim());
      }
    }
  }
  return chunks.join('\n').trim();
}

async function callGemini(
  input: GeminiStep[],
  systemInstruction: string,
  allowTools: boolean
): Promise<GeminiInteractionResponse> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) throw new Error('GEMINI_API_KEY is not configured');

  const response = await fetch(GEMINI_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey,
      'Api-Revision': '2026-05-20',
    },
    body: JSON.stringify({
      model: process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite',
      input,
      system_instruction: systemInstruction,
      tools: allowTools ? GEMINI_TOOLS : undefined,
      generation_config: {
        max_output_tokens: 2000,
        temperature: 0.3,
        tool_choice: allowTools ? 'auto' : 'none',
      },
      // Keep private account data out of Google's stored interaction logs.
      store: false,
    }),
  });

  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Gemini API failed (${response.status}): ${detail.slice(0, 500)}`);
  }

  return (await response.json()) as GeminiInteractionResponse;
}

async function runAssistantWithGemini(
  message: string,
  history: AssistantRequest['history'],
  userId: string
) {
  const steps: GeminiStep[] = [
    ...history.slice(-MAX_HISTORY_MESSAGES).map((item) =>
      item.role === 'assistant' ? geminiAssistantStep(item.content) : geminiUserStep(item.content)
    ),
    geminiUserStep(message),
  ];

  const sources: Source[] = [];
  const listingResults: any[] = [];
  const toolContextParts: string[] = [];
  let lastText = '';

  for (let round = 0; round < MAX_TOOL_ROUNDS; round += 1) {
    const response = await callGemini(steps, SYSTEM_PROMPT, true);
    if (Array.isArray(response.steps)) steps.push(...response.steps);

    const text = extractGeminiText(response);
    if (text) lastText = text;

    const functionCalls = (response.steps || []).filter(
      (step) => Boolean(step) && (step as any).type === 'function_call'
    );

    if (!functionCalls.length) {
      const toolContext = toolContextParts.join('\n\n');
      return {
        responseText: lastText || buildLocalAnswer(toolContext),
        sources,
        toolContext,
        listings: listingResults,
      };
    }

    for (const [index, rawCall] of functionCalls.entries()) {
      const call = rawCall as {
        id?: unknown;
        call_id?: unknown;
        name?: unknown;
        arguments?: unknown;
      };
      const name = typeof call.name === 'string' ? call.name : '';
      const callId =
        typeof call.id === 'string'
          ? call.id
          : typeof call.call_id === 'string'
            ? call.call_id
            : `call_${round}_${index}`;

      // The same server-side tool executor is used for Gemini and Anthropic.
      // Private tools always receive the authenticated userId, never model input.
      const result = await executeTool(name, call.arguments, userId).catch((error) => {
        console.error(`[assistant] Gemini tool ${name} failed:`, error);
        return {
          context: '',
          content: JSON.stringify({ error: 'Tool unavailable' }),
          sources: [],
          listings: [],
          isError: true,
        } satisfies ToolResult;
      });

      if (result.context) toolContextParts.push(result.context);
      sources.push(...result.sources);
      if (result.listings) listingResults.push(...result.listings);
      steps.push({
        type: 'function_result',
        name,
        call_id: callId,
        result: [{ type: 'text', text: result.content }],
      });
    }
  }

  const toolContext = toolContextParts.join('\n\n');
  try {
    const final = await callGemini(
      steps,
      `${SYSTEM_PROMPT}\n\nThe tool budget is exhausted. Answer now using only the tool results already provided. Do not call more tools.`,
      false
    );
    return {
      responseText: extractGeminiText(final) || buildLocalAnswer(toolContext),
      sources,
      toolContext,
      listings: listingResults,
    };
  } catch (error) {
    console.error('[assistant] Gemini final answer failed, using local answer:', error);
    return {
      responseText: buildLocalAnswer(toolContext),
      sources,
      toolContext,
      listings: listingResults,
    };
  }
}

async function runAssistantWithTools(message: string, history: AssistantRequest['history'], userId: string) {
  const anthropic = getAnthropicClient();
  const messages: Anthropic.MessageParam[] = [
    ...history.slice(-MAX_HISTORY_MESSAGES).map((item) => ({
      role: item.role,
      content: item.content,
    })),
    { role: 'user' as const, content: message },
  ];

  const sources: Source[] = [];
  const listingResults: any[] = [];
  const toolContextParts: string[] = [];
  let lastText = '';

  for (let round = 0; round < MAX_TOOL_ROUNDS; round += 1) {
    const response = await anthropic.messages.create({
      model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-5',
      max_tokens: 2000,
      temperature: 0.3,
      system: SYSTEM_PROMPT,
      messages,
      tools: TOOLS,
      tool_choice: { type: 'auto' },
    });

    const text = response.content
      .filter((block): block is Anthropic.TextBlock => block.type === 'text')
      .map((block) => block.text)
      .join('\n')
      .trim();
    if (text) lastText = text;

    const toolUses = response.content.filter(
      (block): block is Anthropic.ToolUseBlock => block.type === 'tool_use'
    );

    if (!toolUses.length || response.stop_reason !== 'tool_use') {
      return {
        responseText: lastText || buildLocalAnswer(toolContextParts.join('\n\n')),
        sources,
        toolContext: toolContextParts.join('\n\n'),
        listings: listingResults,
      };
    }

    const assistantContent: Anthropic.MessageParam['content'] = response.content.map((block) =>
      block.type === 'text'
        ? { type: 'text' as const, text: block.text }
        : {
            type: 'tool_use' as const,
            id: block.id,
            name: block.name,
            input: block.input,
          }
    );
    messages.push({ role: 'assistant', content: assistantContent });

    const toolResults: Anthropic.ToolResultBlockParam[] = [];
    for (const toolUse of toolUses) {
      const result = await executeTool(toolUse.name, toolUse.input, userId).catch((error) => {
        console.error(`[assistant] tool ${toolUse.name} failed:`, error);
        return {
          context: '',
          content: JSON.stringify({ error: 'Tool unavailable' }),
          sources: [],
          listings: [],
          isError: true,
        } satisfies ToolResult;
      });

      if (result.context) toolContextParts.push(result.context);
      sources.push(...result.sources);
      toolResults.push({
        type: 'tool_result',
        tool_use_id: toolUse.id,
        content: result.content,
        is_error: result.isError,
      });
    }
    messages.push({ role: 'user', content: toolResults });
  }

  // Tool budget exhausted: ask for a final answer without allowing more calls.
  try {
    const final = await anthropic.messages.create({
      model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-5',
      max_tokens: 2000,
      temperature: 0.3,
      system: `${SYSTEM_PROMPT}\n\nThe tool budget is exhausted. Answer now using only the tool results already provided. Do not call more tools.`,
      messages,
    });
    const finalText = final.content
      .filter((block): block is Anthropic.TextBlock => block.type === 'text')
      .map((block) => block.text)
      .join('\n')
      .trim();
    return {
      responseText: finalText || buildLocalAnswer(toolContextParts.join('\n\n')),
      sources,
      toolContext: toolContextParts.join('\n\n'),
      listings: listingResults,
    };
  } catch (error) {
    console.error('[assistant] final answer failed, using local answer:', error);
    return {
      responseText: buildLocalAnswer(toolContextParts.join('\n\n')),
      sources,
      toolContext: toolContextParts.join('\n\n'),
      listings: listingResults,
    };
  }
}

async function runAssistantWithGroq(
  message: string,
  history: AssistantRequest['history'],
  userId: string
) {
  const config = getGroqConfig();
  const messages: Array<Record<string, unknown>> = [
    { role: 'system', content: SYSTEM_PROMPT },
    ...history.slice(-MAX_HISTORY_MESSAGES).map((item) => ({
      role: item.role,
      content: item.content,
    })),
    { role: 'user', content: message },
  ];

  const sources: Source[] = [];
  const listingResults: any[] = [];
  const toolContextParts: string[] = [];
  let lastText = '';

  for (let round = 0; round < MAX_TOOL_ROUNDS; round += 1) {
    const response = await fetch(`${config.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify({
        model: config.model,
        messages,
        tools: GROQ_TOOLS,
        tool_choice: 'auto',
        temperature: 0.3,
        max_tokens: 2000,
      }),
    });

    if (!response.ok) {
      const detail = await response.text();
      throw new Error(`Groq API failed (${response.status}): ${detail.slice(0, 500)}`);
    }

    const data = (await response.json()) as {
      choices?: Array<{
        message?: {
          content?: string | null;
          tool_calls?: Array<{
            id?: string;
            type?: string;
            function?: { name?: string; arguments?: string };
          }>;
        };
        finish_reason?: string;
      }>;
    };

    const assistantMessage = data.choices?.[0]?.message;
    const text = typeof assistantMessage?.content === 'string' ? assistantMessage.content.trim() : '';
    if (text) lastText = text;

    const toolCalls = Array.isArray(assistantMessage?.tool_calls) ? assistantMessage.tool_calls : [];
    if (!toolCalls.length) {
      const toolContext = toolContextParts.join('\\n\\n');
      return {
        responseText: lastText || buildLocalAnswer(toolContext),
        sources,
        toolContext,
        listings: listingResults,
      };
    }

    messages.push({
      role: 'assistant',
      content: assistantMessage?.content ?? null,
      tool_calls: toolCalls,
    });

    for (const [index, toolCall] of toolCalls.entries()) {
      const name = typeof toolCall.function?.name === 'string' ? toolCall.function.name : '';
      const callId = typeof toolCall.id === 'string' ? toolCall.id : `call_${round}_${index}`;
      let args: unknown = {};
      try {
        args = toolCall.function?.arguments ? JSON.parse(toolCall.function.arguments) : {};
      } catch {
        args = {};
      }

      const result = await executeTool(name, args, userId).catch((error) => {
        console.error(`[assistant] Groq tool ${name} failed:`, error);
        return {
          context: '',
          content: JSON.stringify({ error: 'Tool unavailable' }),
          sources: [],
          listings: [],
          isError: true,
        } satisfies ToolResult;
      });

      if (result.context) toolContextParts.push(result.context);
      sources.push(...result.sources);
      if (result.listings) listingResults.push(...result.listings);
      messages.push({
        role: 'tool',
        tool_call_id: callId,
        content: result.content,
      });
    }
  }

  const toolContext = toolContextParts.join('\\n\\n');
  try {
    const finalResponse = await fetch(`${config.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify({
        model: config.model,
        messages: [
          ...messages,
          {
            role: 'system',
            content:
              'The tool budget is exhausted. Answer now using only the tool results already provided. Do not call more tools.',
          },
        ],
        temperature: 0.3,
        max_tokens: 2000,
      }),
    });

    if (!finalResponse.ok) throw new Error(`Groq final answer failed (${finalResponse.status})`);
    const finalData = (await finalResponse.json()) as {
      choices?: Array<{ message?: { content?: string | null } }>;
    };
    const finalText = finalData.choices?.[0]?.message?.content?.trim() || '';
    return {
      responseText: finalText || buildLocalAnswer(toolContext),
      sources,
      toolContext,
      listings: listingResults,
    };
  } catch (error) {
    console.error('[assistant] Groq final answer failed, using local answer:', error);
    return {
      responseText: buildLocalAnswer(toolContext),
      sources,
      toolContext,
      listings: listingResults,
    };
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Must be verified to use AI Assistant' }, { status: 403 });
    }

    // The JWT can be stale, so verify status against the database.
    const dbUser = await prisma.user.findUnique({
      where: { id: (session.user as any).id },
      select: { status: true },
    });
    if (!dbUser || dbUser.status !== 'VERIFIED') {
      return NextResponse.json({ error: 'Must be verified to use AI Assistant' }, { status: 403 });
    }

    const { message, history } = (await request.json()) as AssistantRequest;

    if (!message || !message.trim()) {
      return NextResponse.json({ error: 'Message required' }, { status: 400 });
    }

    // Mask offensive words in the user's message and history before processing.
    const cleanMessage = maskProfanity(message);
    const cleanHistory = (history || []).map((h) => ({
      ...h,
      content: typeof h.content === 'string' ? maskProfanity(h.content) : h.content,
    }));

    // Check for academic integrity violations before any AI/tool call.
    const academicViolations = [
      'do my assignment',
      'do my homework',
      'answer my exam',
      'take my quiz',
      'write my thesis',
      'write my essay',
      'solve my problem set',
      'complete my project',
      'do it for me',
      'answers for',
      'cheat on',
      'plagiarize',
    ];

    const lowerMessage = cleanMessage.toLowerCase();
    for (const violation of academicViolations) {
      if (lowerMessage.includes(violation)) {
        return NextResponse.json({
          response: `I can't help with that request. e-benTAU's Academic Integrity Policy prohibits completing assignments, answering exams, or creating academic submissions for others.

**What I CAN help with:**
- Explaining concepts and theories
- Review sessions for upcoming exams
- Study techniques and time management
- Finding relevant study materials on the platform
- Connecting you with verified tutors for concept explanations

Would you like me to help you find a tutor for concept explanations or review sessions instead?`,
          sources: [{ title: 'Academic Integrity Policy', url: '/policies/academic-integrity' }],
        });
      }
    }

    const userId = (session.user as any).id as string;
    const provider = resolveAIProvider();
    let responseText: string;
    let sources: Source[] = [];
    let listings: any[] = [];

    if (provider === 'local') {
      const fallback = await buildKeywordFallbackContext(cleanMessage, userId);
      sources = fallback.sources;
      listings = fallback.listings || [];
      responseText = buildLocalAnswer(fallback.context);
    } else {
      try {
        const result =
          provider === 'gemini'
            ? await runAssistantWithGemini(cleanMessage, cleanHistory, userId)
            : provider === 'groq'
              ? await runAssistantWithGroq(cleanMessage, cleanHistory, userId)
              : await runAssistantWithTools(cleanMessage, cleanHistory, userId);
        responseText = result.responseText;
        sources = result.sources;
        listings = result.listings || [];

        // If the AI failed before any tool result, use the keyword path so the
        // answer is still grounded in real platform data.
        if (!result.toolContext && !responseText) {
          const fallback = await buildKeywordFallbackContext(cleanMessage, userId);
          sources = fallback.sources;
          listings = fallback.listings || [];
          responseText = buildLocalAnswer(fallback.context);
        }
      } catch (aiError) {
        console.error(`[assistant] ${provider} failed, using local answer:`, aiError);
        const fallback = await buildKeywordFallbackContext(cleanMessage, userId);
        sources = fallback.sources;
        listings = fallback.listings || [];
        responseText = buildLocalAnswer(fallback.context);
      }
    }

    await prisma.assistantChat
      .create({
        data: {
          userId,
          messagesJson: [
            { role: 'user', content: cleanMessage },
            { role: 'assistant', content: maskProfanity(responseText) },
          ] as any,
        },
      })
      .catch(() => {}); // Non-blocking

    const uniqueSources = sources.filter(
      (source, index, all) => all.findIndex((item) => item.url === source.url) === index
    );

    const uniqueListings = listings.filter(
      (item, index, all) =>
        all.findIndex((other) => (other.id || other.url) === (item.id || item.url)) === index
    );

    return NextResponse.json({
      response: maskProfanity(responseText),
      sources: uniqueSources.slice(0, 5),
      listings: uniqueListings.slice(0, 6),
    });
  } catch (error) {
    console.error('Assistant error:', error);
    return NextResponse.json({
      response: 'I encountered an error. Please try again or rephrase your question.',
      sources: [],
    });
  }
}
