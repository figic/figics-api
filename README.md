# figics-api

Modular monolith backend for Figics OS. Phase 1 ships Figics CRM and Figics CMS. Organization flags reserve Connect and Workforce for later, without those collections.

## Requirements

- Node.js 22+
- MongoDB 7

## Local setup

```bash
cp .env.example .env
docker compose up -d
npm install
npm run start:dev
```

The API listens on `http://localhost:4100`. Resource routes are mounted at `/v1`. A breaking change can be added later as `/v2` without moving `/v1`.

- Swagger UI: `http://localhost:4100/api/docs`
- OpenAPI JSON: `http://localhost:4100/api/docs-json`
- Health: `http://localhost:4100/health`
- Current contract: `http://localhost:4100/v1`

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run start:dev` | Watch mode |
| `npm run build` | Compile to `dist/` |
| `npm run start:prod` | Run the compiled app |
| `npm test` | Permission and cursor unit tests |
| `npm run test:e2e` | Health route smoke test |

## Environment

Copy `.env.example`. Required values are `PORT`, `MONGODB_URI`, `JWT_SECRET`, and `CORS_ORIGINS`. Cloudflare R2 variables can stay empty until media uploads are exercised. Presign requests return `503` until `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, and `R2_BUCKET_NAME` are set.

Object keys use `orgs/{orgId}/projects/{projectId}/{module}/{uuid}-{filename}`.

JWT access tokens expire after 7 days and carry `{ userId, platformRole }`.

## Tenancy

`User -> Organization -> Project`.

Project-scoped collections (`crm_leads`, `crm_pipelines`, `crm_activities`, `cms_models`, `cms_entries`, `cms_revisions`, `media_assets`) require `orgId` and `projectId`, with compound indexes that lead with those fields. Notes and content versions live in their own collections.

Customer roles are `superAdmin`, `admin`, `support`, `billing`, and `member`. Creating an organization makes the creator `superAdmin`, and the last `superAdmin` cannot be removed or demoted. `billing` can call `/v1/orgs/:orgId/billing/*` only. `member` is reserved for Workforce and cannot manage billing, members, CRM, or CMS in Phase 1.

## Plans

`plans` holds the feature allowlist. A new organization points at the seeded Starter plan:

```json
{ "type": "predefined", "planId": "<plans._id>" }
```

The allowlist and module flags (`crm`, `cms`, `connect`, `workforce`) live on the plan. The organization document stores the plan pointer only. Staff can instead set `type` to `other` and store both the allowlist and module flags on `organizations.plan`. A member can perform an action only when both their role and the resolved allowlist include that permission. API responses still include `enabledModules` on the organization, resolved from the plan. `figicsAdmin` manages plans at `/v1/admin/plans` and assigns one with `PATCH /v1/admin/organizations/:orgId/plan`.

## API keys

`superAdmin` and `admin` issue keys at `/v1/orgs/:orgId/api-keys` when the plan includes `apiKeys:write`. The full key is returned once (`fgk_…`). External systems send it as `Authorization: Bearer fgk_…`. A key can call only the scopes it was given, and those scopes must already be on the organization plan. Keys cannot manage the organization, billing, members, or other keys.

Platform roles `figicsAdmin` and `figicsSupport` protect `/v1/admin/*`. Support is read-only. Each admin request is appended to immutable `platform_audit_logs`.

CRM and CMS do not import each other's Mongoose models. A public CMS form emits `cms.form.submitted`, and CRM creates a lead when that module is enabled.
