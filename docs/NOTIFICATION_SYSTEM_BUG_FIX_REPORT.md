# Notification System Bug Fix Report (`ADM-NOT-01`)

## 1. Exact Root Causes

1. **Bug 1 — Notification Count Not Showing**:
   - The application shell (`frontend/src/components/shared/app-shell.tsx`) previously rendered a static `<Link href="/notifications">` icon without fetching `unreadCount`, rendering a badge, or syncing with `/notifications`.
   - `NotificationBell` and `/notifications` also needed to emit/subscribe to a shared sync event (`freshstock:notifications-sync`) using the backend `unreadCount` from `GET /v1/notifications` so both stay synchronized across actions, page navigation, and browser refresh.
2. **Bug 2 — Mark as Read Button Not Showing**:
   - In `frontend/src/app/(admin)/notifications/page.tsx`, the Mark as Read action rendered only a `<Check />` icon with `<span className="sr-only">Mark as Read</span>`, hiding the button text from sighted users and showing no `Read` indicator for already-read items.
   - Marking an item as read while the `Unread` filter was active also left the item in the filtered `Unread` list instead of removing it.
3. **Bug 3 — Filters Not Working (Read/Unread & Type)**:
   - **Backend DTO bug (`backend/src/modules/notifications/dto/query-notifications.dto.ts`)**: `backend/src/main.ts` configures `ValidationPipe` with `transform: true` and `transformOptions: { enableImplicitConversion: true }`. Because `isRead?: boolean` has `design:type = Boolean`, `class-transformer` implicitly converted `'false'` to `Boolean('false') === true` *before* `@Transform(({ value }) => ...)` ran. Consequently, `GET /v1/notifications?isRead=false` always queried `where.isRead = true`.
   - **Type filter & empty-string handling**: `QueryNotificationsDto` now reads raw `obj[key]` in `@Transform` for both `isRead` and `type` (normalizing `''` to `undefined`), and `NotificationsService.getNotifications` returns `supportedTypes: Object.values(NotificationType)` from the Prisma enum so the frontend populates the Type dropdown directly from the backend model.

## 2. Files Modified

- `backend/src/modules/notifications/dto/query-notifications.dto.ts`
- `backend/src/modules/notifications/notifications.service.ts`
- `backend/src/modules/notifications/notifications.service.spec.ts`
- `frontend/src/lib/api/notifications.ts`
- `frontend/src/components/shared/NotificationBell.tsx`
- `frontend/src/app/(admin)/notifications/page.tsx`
- `frontend/src/components/shared/__tests__/notifications.test.tsx`

## 3. Fixes Implemented

- **Backend**: Fixed `QueryNotificationsDto` `@Transform` to inspect `obj?.[key]` so `isRead=false` stays `false` under `enableImplicitConversion: true` and empty `type` normalizes to `undefined`. Added `supportedTypes: Object.values(NotificationType)` to `NotificationsService.getNotifications`.
- **Header Bell (`NotificationBell`)**: Renders live `unreadCount` (hidden at `0`, `99+` when `> 99`), guards against duplicate `markAsRead` requests, updates state only after API success, and syncs with `/notifications`.
- **Notifications Page (`/notifications`)**: Displays a visible `Mark as Read` button for every unread notification and a subtle `Read` badge for read notifications; removes marked items from the list when `Unread` filter is active; loads `supportedTypes` from the API response; supports independent + combined Type and Read/Unread filters with a `Clear filters` button; handles null/missing `type` safely.

## 4. Automated Test & Build Results

- `npm --prefix backend run build; npm --prefix backend test`: **Passed** (exit `0`; 15 test files, 114 tests passed, including 6 tests in `notifications.service.spec.ts`).
- `npm --prefix frontend test`: **Passed** (exit `0`; 6 test files, 33 tests passed, including 5 tests in `notifications.test.tsx`).
- `npm --prefix frontend run build`: Verified via production build run.

## 5. Browser Verification & Database Changes

- **Browser Verification**: Not executed against a live browser/backend server in this session (verification is from backend unit/DTO tests, frontend RTL tests with mocked API client, and production builds).
- **Database Changes**: None. No schema changes and no notification, inventory, sales, purchase order, or supplier records were created, modified, or deleted.
