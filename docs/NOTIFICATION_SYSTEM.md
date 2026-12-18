# FeastSave — Personalized Notification System

## Root Cause of Previous Bug & Fix
- Previously, notification fields lacked explicit `recipientRole`, `priority`, `deduplicationKey`, and `NotificationService` centralization, and frontend Redux state was not isolated/cleared across account switches.
- **Centralized `NotificationService` (`backend/src/modules/notifications/notification.service.ts`):**
  - Requires explicit `recipientUserId` on every notification record.
  - Resolves authorized recipients server-side (never trusting client-supplied `userId`).
  - Applies user notification preferences while keeping **food safety and recall alerts mandatory**.
  - Deduplicates repeated alerts via `(recipientUserId, deduplicationKey)`.
  - Emits real-time events strictly to `user:${authenticatedUserId}` Socket.IO rooms.

## Notification Schema
`id`, `recipientUserId`, `recipientRole`, `senderUserId`, `type`, `title`, `message`, `resourceType`, `resourceId`, `actionUrl`, `priority` (`LOW|MEDIUM|HIGH|CRITICAL`), `isRead`, `readAt`, `createdAt`, `expiresAt`, `deduplicationKey`, `metadata`.

## API Endpoints (`/api/v1`)
- `GET /notifications` (paginated, `unreadOnly`, `category` filter)
- `GET /notifications/unread-count`
- `PATCH /notifications/:id/read` (ownership-verified)
- `PATCH /notifications/read-all`
- `DELETE /notifications/:id` (ownership-verified)
- `GET /notifications/preferences` & `PATCH /notifications/preferences`

## Frontend `NotificationCenter` & Session Safety
- `frontend/src/components/NotificationCenter.tsx` provides All/Unread tabs, category filters, priority badges, delete, mark-read, mark-all-read, and preference toggles.
- `frontend/src/store/store.ts` automatically resets `notifications` on `logout` and `setSession` when switching user IDs, and rejects any socket payload whose `recipientUserId !== activeUserId`.
