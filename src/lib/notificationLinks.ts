/**
 * Destination for every notification type, shared by the bell dropdown and the
 * full notifications page, so clicking a notification always has an outcome.
 */
export function notificationHref(
  notification: { id: string; type: string; payloadJson: any },
  isAdmin = false
): string {
  const payload =
    notification.payloadJson && typeof notification.payloadJson === 'object'
      ? notification.payloadJson
      : {};
  const detail = `/notifications?notification=${encodeURIComponent(notification.id)}`;

  const withId = (prefix: string, id: unknown, fallback: string) =>
    id ? `${prefix}/${encodeURIComponent(String(id))}` : fallback;

  switch (notification.type) {
    case 'VERIFICATION_RESULT':
      return '/profile';
    case 'NEW_MESSAGE':
      return payload.conversationId
        ? `/messages?conversationId=${encodeURIComponent(String(payload.conversationId))}`
        : '/messages';
    case 'NEW_PROPOSAL':
    case 'PROPOSAL_SELECTED':
      return withId('/needs', payload.needId, '/needs');
    case 'ORDER_PAID':
    case 'ORDER_RECEIVED':
    case 'ORDER_STATUS_CHANGED':
    case 'MEETUP_REMINDER':
    case 'REVIEW_RECEIVED':
    case 'REVIEW_REPLY':
      return withId('/orders', payload.orderId, '/orders');
    case 'REVIEW_AVAILABLE':
      return payload.orderId
        ? `/orders/${encodeURIComponent(String(payload.orderId))}/review`
        : '/orders';
    case 'EVENT_PENDING':
      return isAdmin ? '/admin/events' : '/events';
    case 'EVENT_APPROVED':
    case 'EVENT_REJECTED':
    case 'EVENT_REMINDER':
      return withId('/events', payload.eventId, '/events');
    case 'PAYOUT_RELEASED':
      return '/wallet';
    case 'LISTING_PENDING_REVIEW':
      return isAdmin ? '/admin/listings?status=PENDING_REVIEW' : '/dashboard/seller';
    case 'LISTING_REVIEW_RESULT':
      return payload.listingId
        ? `/marketplace/${encodeURIComponent(String(payload.listingId))}`
        : '/dashboard/seller';
    case 'NEW_REPORT':
      return isAdmin
        ? payload.reportId
          ? `/admin/reports/${encodeURIComponent(String(payload.reportId))}`
          : '/admin/reports'
        : detail;
    case 'MODERATION_WARNING':
    case 'MODERATION_ACTION':
      return '/profile';
    case 'REPORT_INFO_REQUESTED':
    case 'REPORT_OUTCOME':
    default:
      return detail;
  }
}
