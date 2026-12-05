import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { addConnection, removeConnection } from '@/lib/realtime';

// Depends on the session/request, so never let Next evaluate this route at
// build time (doing so logs "Dynamic server usage" and can cache a stale body).
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const userId = (session.user as any).id;

    // Create SSE stream
    const stream = new ReadableStream({
      start(controller) {
        addConnection(userId, controller);

        // Send initial connection event
        controller.enqueue(`data: ${JSON.stringify({ type: 'connected', userId })}\n\n`);

        // Heartbeat interval
        const heartbeat = setInterval(() => {
          try {
            controller.enqueue(`data: ${JSON.stringify({ type: 'heartbeat', timestamp: Date.now() })}\n\n`);
          } catch {
            clearInterval(heartbeat);
          }
        }, 30000);

        // Cleanup on close
        request.signal.addEventListener('abort', () => {
          clearInterval(heartbeat);
          removeConnection(userId, controller);
        });
      },
    });

    return new NextResponse(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
      },
    });
  } catch (error) {
    console.error('SSE error:', error);
    return NextResponse.json({ error: 'Failed to establish SSE connection' }, { status: 500 });
  }
}
