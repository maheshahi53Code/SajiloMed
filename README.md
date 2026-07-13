# SajiloMed

Nepal's verified medicine marketplace — a two-sided, verification-first platform built from
the `design_handoff_sajilomed/` hi-fi prototypes. Three surfaces share one component library
and design-token set:

1. **Customer marketplace** — `/` (search, compare verified pharmacies, care plans, rare-medicine finder)
2. **Pharmacy seller portal / ERP** — `/portal` (IRD-compliant billing, sales/purchase/inventory, blind restock bidding, auto-order)
3. **Wholesaler/importer portal** — `/supplier` (anonymized demand board + bidding)

"**SajiloMed Central**" is a first-class entity: every supplier↔pharmacy trade clears through
it as merchant of record, producing **two documents** (supplier→Central purchase, Central→pharmacy
sale) so both sides stay mutually anonymous end to end.

## Stack

Next.js (App Router) · TypeScript · Tailwind CSS v4 (tokens in `src/app/globals.css` `@theme`) ·
shadcn/ui-style primitives on Radix · Lucide · Recharts · Prisma 7 + PostgreSQL · Zod ·
TanStack Query · Auth.js v5 (credentials, role-based JWT) · Vitest + Playwright

## Boot it

```bash
# 1. Postgres (any 14+); then create the database:
createuser sajilomed --createdb --pwprompt   # password: sajilomed (or edit .env)
createdb sajilomed -O sajilomed

# 2. Configure
cp .env.example .env                          # set DATABASE_URL + AUTH_SECRET

# 3. Install, push schema, seed (mirrors the design prototypes)
npm install
npm run db:push
npm run db:seed

# 4. Run
npm run dev                                   # http://localhost:3000
```

### Demo accounts (password `sajilomed123`)

| Surface | Email |
| --- | --- |
| Pharmacy ERP (Sagarmatha · Gold tier) | `pharmacy@sagarmatha.com.np` |
| Supplier (Everest, wholesaler) | `supplier@everest.com.np` |
| Supplier (Kantipur, wholesaler) | `supplier@kantipur.com.np` |
| Customer | `anjali@example.com` |
| Admin | `admin@sajilomed.com` |

## Business rules implemented

- **Blind, two-sided anonymity** — suppliers appear to pharmacies only as "Verified Supplier ·
  Bidder A/B/C"; pharmacies appear to suppliers only as "Pharmacy #A314". Enforced at the API
  layer via DTO mappers in `src/server/dto/` (counterparty PII is never serialized), not just UI.
- **Immutable, gap-free sequential invoices** — `DocCounter` rows incremented with
  `SELECT … FOR UPDATE` inside the same transaction that inserts the document. No update path
  exists for issued documents; corrections only via sequential credit notes.
- **IRD tax invoice** — seller PAN/VAT + DDA licence, buyer PAN (B2B), BS miti + AD date,
  13% VAT, amount in words, "computer-generated invoice" note; print/PDF via print stylesheet.
- **VAT annexure (CSV)** export from sales & purchase registers; Net VAT = output − input.
- **Auto-order** — `suggestedQty = max(0, ceil((avgDailySale × coverDays − stock) / packSize) × packSize)`,
  editable cover-days/qty, approve toggles, bundle to ONE blind restock request.
- **Brand vs generic lines** — generic lines invite equivalent-brand substitute bids; brand
  lines require the exact brand; the flag carries to the supplier demand board.
- **Tiers** — General (free, ≤3 bids, 48 h), Premium (unlimited, best-price + expiry ≥ 18 mo),
  Gold (two-way incoming offers, credit line, shortage priority, structured bid terms).
- **Merchant-of-record VAT** (⚠️ verify with a Nepal VAT advisor): implemented behind
  `src/server/central/vatPosting.ts` with a `FULL_MOR` default (input VAT on the supplier leg,
  output VAT on the pharmacy leg) and a `COMMISSION_ONLY` alternative — swap in one place.

## Seed-data canon

"Today" is **Ashadh 29, 2083 BS = 2026-07-13 AD**, the tail of FY **2082/83**. The prototype
paired Miti 2082-03-27 with AD 2026-07-11, which is calendar-inconsistent; the seed keeps every
label format (FY string, invoice `SM-2082/83-004172`, month names Magh→Ashadh) and uses the
calendar-correct BS year 2083 for current dates. Bid purchases post to the purchase register as
**"SajiloMed Central"** (the confidentiality rule wins over the prototype's named-supplier mock row).

Money is stored as **integer paisa**. BS↔AD conversion lives in `src/lib/bs-date.ts`
(tables verified against Nepali New Year anchors 2080–2084).

## Tests

```bash
npm test          # Vitest: invoice numbering, VAT math, auto-order formula, anonymity DTOs, BS dates
npm run test:e2e  # Playwright: portal routing, sales tabs, approve→bid flow, invoice print
```
