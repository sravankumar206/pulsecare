# PulseCare AI Health Assistant — Security & Firestore Rules Specification

## Access Control Matrix
| Collection | Owner (Signed-in User) | Moderator | Admin / Super Admin | Unauthenticated |
| :--- | :--- | :--- | :--- | :--- |
| `/users/{userId}` | Get, Create (default `User` role, `Active`), Update safe profile & presence fields only, Delete own | Get, List, Update safe status/presence/profile fields (cannot promote roles or delete) | Get, List, Update any user field (including `role`, `accountStatus`, `isPremium`), Delete | Deny all |
| `/users/{userId}/healthProfile/{docId}` | Full CRUD on own health profile | Deny | Delete cascade on user deletion only | Deny all |
| `/admins/{adminId}` | Get own admin doc | Get, List | Full CRUD (bootstrapped owner `sravankumarj701@gmail.com` with verified email can initialize Super Admin doc) | Deny all |
| `/sessions/{sessionId}` | Create, Update, Get, List own sessions | Get, List, Update session status | Get, List, Update, Delete | Deny all |
| `/auditLogs/{logId}` | Deny | Get, List, Create immutable log | Get, List, Create immutable log (`update`/`delete` forbidden) | Deny all |
| `/notifications/{notifId}` | Get, List own notifications; mark `read` | Get, List, Create | Get, List, Create, Delete | Deny all |

## Anti-Escalation & Input Guarantees
- Default-deny root match `/{document=**}`.
- Strict schema key whitelisting (`hasAll`, `hasOnly`) and bounded lengths on all fields.
- Normal users cannot set or escalate `role`, `accountStatus`, or `isPremium`.
- `sravankumarj701@gmail.com` requires `request.auth.token.email_verified == true` to bootstrap Super Admin privileges.
- All Admin API endpoints additionally require a verified Firebase ID token, server-side 2FA OTP verification, and a short-lived signed Admin JWT (`HS256`) with RBAC checks and AES-256-GCM encryption for sensitive audit/telemetry fields.
