export const NOTIFICATIONS_SYNC_EVENT = 'freshstock:notifications-sync';

export interface NotificationsSyncDetail {
  unreadCount?: number;
  source?: 'bell' | 'page';
}

export function emitNotificationsSync(detail: NotificationsSyncDetail = {}): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent<NotificationsSyncDetail>(NOTIFICATIONS_SYNC_EVENT, { detail }));
}

export function subscribeNotificationsSync(
  handler: (detail: NotificationsSyncDetail) => void,
): () => void {
  if (typeof window === 'undefined') return () => {};
  const listener = (event: Event) => {
    const customEvent = event as CustomEvent<NotificationsSyncDetail>;
    handler(customEvent.detail ?? {});
  };
  window.addEventListener(NOTIFICATIONS_SYNC_EVENT, listener);
  return () => window.removeEventListener(NOTIFICATIONS_SYNC_EVENT, listener);
}
