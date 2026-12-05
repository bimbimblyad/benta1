// SSE connections cannot survive serverless functions (each request is a
// separate short-lived invocation). On Vercel we poll lightweight endpoints
// instead; local single-process deployments keep the instant SSE path.

export const REALTIME_MODE: 'sse' | 'poll' =
  process.env.NEXT_PUBLIC_REALTIME_MODE === 'poll' ||
  Boolean(process.env.NEXT_PUBLIC_VERCEL_ENV)
    ? 'poll'
    : 'sse';
