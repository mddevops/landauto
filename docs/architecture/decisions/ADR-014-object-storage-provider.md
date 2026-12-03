# ADR-014 — Object Storage Provider (Beget S3-compatible)

**Status:** Accepted (owner, 2026-12-03: credentials provisioned in env; «Storage … будем использовать»)  
**Resolves:** D-076 (object storage provider); supersedes the open stance of D-072 for production media  
**Builds on:** ADR-003 (immutable Site Asset files), D-075 / D-116 (asset ownership and copy semantics), X-017 (byte quotas from metadata)  
**Backlog:** X-003 (docs); implementation `X-051 — Object Storage Switchover`  
**Leaves open:** separate CDN / edge cache; public bucket ACLs; bulk historical migrate tooling; moving platform catalog / Series Media off local disk

## Context

- Customer media today (Site Assets, Workspace Assets, Stock / Vehicle photos, Popup media) writes to the Laravel `local` disk with server-generated private paths. Draft and published delivery go through Landflow controllers, not raw filesystem URLs.
- Quotas (X-017) count `size_bytes` (and related metadata), not live `Storage::size()` probes.
- Staging/production need durable object storage off the app server. A Beget S3-compatible bucket is already provisioned; AWS_* keys exist in server/local `.env`. Until this ADR is Accepted, media must stay on local disk even if those keys are present (BACKLOG X-003).
- X-051 must not invent both a read-fallback **and** a mandatory one-time migrate; the ADR picks one.

## Options considered

- **A. Keep local disk only** — simplest; fails production durability / scale goals.
- **B. Beget S3-compatible via Laravel `s3` disk** — path-style endpoint; credentials in env; same controller delivery.
- **C. Another cloud object store / first-party CDN now** — no provisioned alternative; CDN can follow later.

## Decision — Option B

1. **Provider:** Beget Object Storage (S3-compatible) is the production/staging object store for **customer-upload media** covered by X-051: Site Assets, Workspace Assets, Stock / Vehicle photos, Popup media.
2. **Laravel wiring:** use the existing `s3` disk in `config/filesystems.php` (`AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_DEFAULT_REGION`, `AWS_BUCKET`, `AWS_ENDPOINT`, `AWS_URL`, `AWS_USE_PATH_STYLE_ENDPOINT=true`). Path-style is required for Beget (`s3.ru1.storage.beget.cloud`).
3. **Media disk selection:** X-051 introduces a dedicated config/env for the customer-media disk (e.g. `LANDFLOW_MEDIA_DISK`, values `local` | `s3`), defaulting to `local` so local/dev/tests stay unchanged unless explicitly configured. Staging/production set it to `s3`. Do not overload unrelated Laravel defaults casually; models must stop hardcoding `local` for those asset kinds.
4. **Secrets:** keys stay in env/config only — never React, published HTML, logs, exports or git. `.env.example` documents non-secret placeholders and Beget path-style notes only.
5. **Serving model:** keep serving through existing authorized controllers (draft: permission-checked; published: published-asset path). Do **not** make the bucket world-readable as part of X-051. Direct public object URLs / CDN remain a later decision.
6. **Immutability:** ADR-003 still holds — write once, never overwrite in place; replacement = new asset + new object key.
7. **Migration strategy (single choice):** **read fallback, no mandatory bulk migrate.** After switchover, new uploads go only to the configured media disk (`s3` on staging/prod). On read, if the object is missing on the media disk, fall back to `local` for the same path so existing files keep working. A one-time migrate script is optional later tooling, not required for X-051 acceptance.
8. **Quotas:** continue to trust stored byte metadata; disk location must not change entitlement math.
9. **Out of scope for X-051:** platform `auto_catalog` / Series Media library disks; Redis; billing; changing published URL shapes beyond what controller-backed delivery already exposes.

## Consequences

- Positive: durable off-box storage; credentials already match the chosen provider; old local objects remain readable without a big-bang migrate; tests can keep `local` / fake disks.
- Negative: dual-location reads until legacy local objects age out or a later migrate runs; operators must keep `LANDFLOW_MEDIA_DISK` and AWS_* correct on each host; misconfigured public buckets would be a security incident — X-051 must not open the bucket.
- Next code task: `X-051` only after this ADR stays Accepted.
