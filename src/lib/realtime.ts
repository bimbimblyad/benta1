// In-memory Server-Sent Events registry.
//
// Next.js compiles each route handler into its own module graph, so a plain
// module-level Map can end up duplicated between the SSE endpoint and the API
// routes that publish events. Keeping the Map on globalThis gives every bundle
// in the same process the same set of open connections.
//
// This is process-local: it works for `next dev` and a single `next start`
// instance. With more than one instance, swap this out for Redis pub/sub.

export interface RealtimeEvent {
  type: string;
  data: unknown;
}

type Controller = ReadableStreamDefaultController<any>;
type ConnectionMap = Map<string, Set<Controller>>;

const globalForRealtime = globalThis as unknown as { __ebentauSSE?: ConnectionMap };

const connections: ConnectionMap = globalForRealtime.__ebentauSSE ?? new Map<string, Set<Controller>>();
globalForRealtime.__ebentauSSE = connections;

function serialize(event: RealtimeEvent): string {
  return `data: ${JSON.stringify(event)}\n\n`;
}

export function addConnection(userId: string, controller: Controller): void {
  let set = connections.get(userId);
  if (!set) {
    set = new Set<Controller>();
    connections.set(userId, set);
  }
  set.add(controller);
}

export function removeConnection(userId: string, controller: Controller): void {
  const set = connections.get(userId);
  if (!set) return;
  set.delete(controller);
  if (set.size === 0) connections.delete(userId);
}

export function broadcastToUsers(userIds: string[], event: RealtimeEvent): void {
  if (userIds.length === 0) return;

  const payload = serialize(event);

  for (const userId of new Set(userIds)) {
    const set = connections.get(userId);
    if (!set) continue;

    for (const controller of [...set]) {
      try {
        controller.enqueue(payload);
      } catch {
        // Stream already closed — drop the dead connection.
        set.delete(controller);
      }
    }

    if (set.size === 0) connections.delete(userId);
  }
}

export function broadcastToUser(userId: string, event: RealtimeEvent): void {
  broadcastToUsers([userId], event);
}

/** Publish to every currently connected user (profile changes are global). */
export function broadcastToAll(event: RealtimeEvent): void {
  const payload = serialize(event);
  for (const [userId, set] of [...connections]) {
    for (const controller of [...set]) {
      try {
        controller.enqueue(payload);
      } catch {
        set.delete(controller);
      }
    }
    if (set.size === 0) connections.delete(userId);
  }
}
