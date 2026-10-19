# AI FreshStock — Security Risk Assessment & Threat Model (STRIDE)

## 1. STRIDE Threat Model

| Asset | Threat (STRIDE) | Threat Scenario & Impact | Preventive Control | Detection & Audit | Verification Test |
|---|---|---|---|---|---|
| User Sessions | Spoofing | Session cookie hijacked to impersonate Admin. | HttpOnly, Secure, SameSite=Lax cookies, idle/absolute timeouts, server revocation. | IP/User-Agent monitoring, login notifications. | Cookie replay after logout returns 401. |
| Passwords | Information Disclosure | DB leak exposes plaintext credentials. | Argon2id hashing with tuned memory/iterations. Passwords never returned or logged. | Secret scanner, DB query auditing. | DB inspection confirms only Argon2 hashes stored. |
| Product Prices | Tampering | Cashier alters price of vegetable during checkout. | Price read directly from Product DB record; Admin-only PATCH route; PriceHistory immutable. | AuditLog on price modifications. | Cashier PATCH `/products/:id/price` returns 403. |
| Weighing Labels | Tampering / Spoofing | Customer prints fake QR code claiming low price. | QR code contains ONLY opaque UUID v4. Price/weight retrieved strictly from server DB. | High failed-lookup rate alerts. | Forged UUID returns generic 404/400; no price trusted from QR. |
| Sales Records | Repudiation | Cashier denies executing a transaction. | Immutable sale record, signed audit trail with actorId, IP, and timestamp. | Periodic sales and register balance reconciliations. | Every checkout transaction creates associated AuditLog row. |
| Inventory Stock | Tampering | Weigher directly adjusts stock levels. | No adjustment endpoints exposed to Weigher; RBAC guard deny-by-default. | Inventory movement ledger reconciliation. | Weigher POST `/inventory/adjustments` returns 403. |
| Audit Logs | Tampering | Admin attempts to erase traces of unauthorized actions. | Append-only database table; application DB user denied UPDATE/DELETE permissions. | External audit export, immutable backups. | Application user DELETE on AuditLog fails with DB error. |
| Login Endpoint | Denial of Service | Brute force password guessing. | Throttling/rate limiting (stricter limit on `/auth/login`), account lockout after consecutive failures. | High failure rate alerts. | 11 rapid failed logins trigger 429 Too Many Requests. |
| ML Service | Spoofing / DoS | Public internet attacker queries ML endpoint directly. | ML service bound to private loopback/network; requires shared secret `X-Internal-Key`. | Request logs, rate monitoring. | Direct HTTP call without valid key returns 401. |
| OpenAI API Key | Information Disclosure | Secret key leaked in frontend browser bundle. | OpenAI invoked strictly server-side inside NestJS; never prefixed with `NEXT_PUBLIC_`. | Static code scans, build artifact inspection. | Search production JS bundle for OpenAI key pattern. |
| AI Assistant | Elevation of Privilege | Prompt injection in product note tries to modify stock. | Assistant service is strictly read-only; no database write tools or mutations provided. | Prompt & completion logging with redaction. | Malicious prompt injected into query produces no state change. |
| CSV Reports | Tampering | Formula injection via malicious product name (e.g. `=cmd...`). | Prefix cells starting with `=, +, -, @` with single quote `'`; Admin-only export. | Export audit trail. | Export with formula string is neutralized safely. |
