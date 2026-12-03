# Notification System Implementation Report (`ADM-NOT-01`)

## 1. Root Causes Identified

1. **Header Notification Bell (`frontend/src/components/shared/app-shell.tsx`)**
   - Previously rendered a static `<Link href="/notifications">` icon without fetching unread counts, rendering an unread badge, providing a toggleable dropdown, or syncing with `/notifications`.
2. **Notifications Page (`frontend/src/app/(admin)/notifications/page.tsx`)**
   - Included four redundant summary cards above the list.
   - Deleted notifications immediately without an inline confirmation step.
   - Did not decrement `unreadCount` when an unread notification was deleted.
   - Did not broadcast state changes to keep the header bell synchronized.

## 2. Files Changed

- **Created** `frontend/src/lib/notifications/sync.ts` — Custom-event synchronization (`emitNotificationsSync`, `subscribeNotificationsSync`) using `freshstock:notifications-sync`.
- **Created** `frontend/src/components/shared/NotificationBell.tsx` — Header notification bell with live unread badge (hidden at `0`, capped at `99+`), toggleable dropdown, outside-click and `Escape` dismissal, recent notifications list, per-item `Mark as read`, `Mark all read`, and `View All Notifications` link to `/notifications`.
- **Modified** `frontend/src/components/shared/app-shell.tsx` — Replaced the static `<Link href="/notifications">` with `{role === 'ADMIN' && <NotificationBell />}`.
- **Modified** `frontend/src/app/(admin)/notifications/page.tsx` — Updated header (`Notifications`, `"Stay updated on important inventory and business activities."`, compact unread badge), `Trigger System Scan` with `scanInFlightRef` duplicate-request guard, backend-supported Type dropdown (`All Types`, `Low Stock`, `Expiry Risk`, `System`), Read/Unread filter (`All`, `Unread`, `Read`), `Mark as Read`, `Mark All Read`, inline `Confirm`/`Cancel` delete confirmation (updating `unreadCount` when unread items are deleted), and 2-way sync with `NotificationBell`.
- **Created** `backend/src/modules/notifications/notifications.service.spec.ts` — Unit tests for `NotificationsService`.
- **Created** `frontend/src/components/shared/__tests__/notifications.test.tsx` — React Testing Library tests covering badge cap (`99+`), hidden zero badge, dropdown toggle/outside-click close, and synchronization between `NotificationBell` and `NotificationsPage`.

## 3. Reused Backend Endpoints & RBAC

No backend business logic, database schema, ML models, or business records (inventory, sales, purchase orders, suppliers) were modified. All UI actions reuse the existing `NotificationsController` (`@Roles(Role.ADMIN)`):

- `POST /v1/notifications/scan` — `scanAndGenerateAlerts`
- `GET /v1/notifications` — `getNotifications` (supports `page`, `limit`, `isRead`, and `type` in `LOW_STOCK | EXPIRY_WARNING | SYSTEM`)
- `PATCH /v1/notifications/:id/read` — `markAsRead`
- `POST /v1/notifications/read-all` — `markAllAsRead`
- `DELETE /v1/notifications/:id` — `deleteNotification`

In the frontend shell (`app-shell.tsx`), `<NotificationBell />` is rendered only when `role === 'ADMIN'`, ensuring `WEIGHER` and `CASHIER` roles do not see or trigger Admin notification requests.

## 4. Verification Results

| Check | Command | Outcome |
| --- | --- | --- |
| Backend build & tests | `npm --prefix backend run build; npm --prefix backend test` | Passed (exit 0; 15 test files, 113 tests passed, including 5 tests in `notifications.service.spec.ts`) |
| Frontend tests | `npm --prefix frontend test` | Passed (exit 0; 6 test files, 31 tests passed, including 3 tests in `notifications.test.tsx`) |
| Frontend production build | `npm --prefix frontend run build` | Passed (exit 0; TypeScript check passed, 33/33 static pages generated) |

## 5. Known Gaps

- Live end-to-end browser UI verification against a running backend/PostgreSQL instance was not executed in this session; verification above covers backend unit tests, frontend component/integration tests (with mocked API client), and production builds.
