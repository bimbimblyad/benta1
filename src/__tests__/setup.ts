// Test setup file for Vitest
import { vi, beforeAll, afterAll } from 'vitest';

// Mock environment variables
vi.stubGlobal('process', {
  env: {
    ...process.env,
    NODE_ENV: 'test',
    PAYMONGO_MODE: 'test',
    PAYMONGO_SECRET_KEY: 'sk_test_mock',
    NEXT_PUBLIC_PAYMONGO_PUBLIC_KEY: 'pk_test_mock',
    PAYMONGO_WEBHOOK_SECRET: 'whsec_test_mock',
    DATABASE_URL: 'file:./test.db',
    AUTH_SECRET: 'test-secret-key-at-least-32-characters-long',
    NEXTAUTH_URL: 'http://localhost:3000',
    APP_URL: 'http://localhost:3000',
  },
});

// Mock next-auth
vi.mock('next-auth', () => ({
  getServerSession: vi.fn(),
}));

// Mock Prisma
vi.mock('@prisma/client', () => ({
  PrismaClient: vi.fn().mockImplementation(() => ({
    user: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      count: vi.fn(),
    },
    order: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      count: vi.fn(),
    },
    payment: {
      findFirst: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
    listing: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      count: vi.fn(),
    },
    review: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    wallet: {
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    ledgerEntry: {
      create: vi.fn(),
    },
    notification: {
      create: vi.fn(),
      createMany: vi.fn(),
    },
    auditLog: {
      create: vi.fn(),
    },
    webhookEvent: {
      findUnique: vi.fn(),
      create: vi.fn(),
    },
    dispute: {
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    refund: {
      create: vi.fn(),
      aggregate: vi.fn(),
    },
    $transaction: vi.fn((callback) => callback({
      order: { update: vi.fn(), findUnique: vi.fn() },
      payment: { update: vi.fn(), updateMany: vi.fn(), create: vi.fn(), findFirst: vi.fn() },
      listing: { update: vi.fn(), findUnique: vi.fn() },
      wallet: { findUnique: vi.fn(), create: vi.fn(), update: vi.fn() },
      ledgerEntry: { create: vi.fn() },
      notification: { create: vi.fn(), createMany: vi.fn() },
      auditLog: { create: vi.fn() },
      webhookEvent: { create: vi.fn() },
      orderItem: { findMany: vi.fn() },
    })),
    $disconnect: vi.fn(),
  })),
}));

// Mock next-auth
vi.mock('next-auth', () => ({
  getServerSession: vi.fn(),
}));

// Mock next/navigation
vi.mock('next/navigation', () => ({
  useRouter: vi.fn(),
  useParams: vi.fn(),
  useSearchParams: vi.fn(),
  usePathname: vi.fn(),
  redirect: vi.fn(),
}));

// Mock next-auth/react
vi.mock('next-auth/react', () => ({
  useSession: vi.fn(() => ({ data: null, status: 'unauthenticated' })),
  signIn: vi.fn(),
  signOut: vi.fn(),
}));

// Mock sharp
vi.mock('sharp', () => ({
  default: vi.fn().mockImplementation(() => ({
    resize: vi.fn().mockReturnThis(),
    jpeg: vi.fn().mockReturnThis(),
    toBuffer: vi.fn().mockResolvedValue(Buffer.from('mock')),
  })),
}));

// Mock formidable
vi.mock('formidable', () => ({
  default: vi.fn().mockImplementation(() => ({
    parse: vi.fn((buffer, callback) => callback(null, {}, {})),
  })),
}));

// Suppress console errors in tests
const originalError = console.error;
beforeAll(() => {
  console.error = (...args) => {
    if (args[0]?.includes?.('Warning:')) return;
    originalError.call(console, ...args);
  };
});

afterAll(() => {
  console.error = originalError;
});