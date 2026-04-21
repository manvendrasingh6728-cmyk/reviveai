# ReviveAI — AI-Powered Customer Retention SaaS

## Stack

- **Frontend**: React + TypeScript + Vite + Tailwind CSS
- **Backend**: Node.js + Express + TypeScript
- **Database**: Prisma + SQLite (swap to PostgreSQL for production)
- **SMS**: Twilio
- **AI**: Anthropic Claude (claude-sonnet-4-6)
- **Payments**: Stripe Subscriptions
- **Reviews**: Google Business Profile API

## Quick Start

### 1. Server setup

```bash
cd server
cp .env.example .env
# Fill in your API keys in .env

npm install
npm run db:generate
npm run db:push
npm run dev
```

### 2. Client setup

```bash
cd client
npm install
npm run dev
```

App runs at `http://localhost:5173`, API at `http://localhost:4000`.

---

## Environment Variables (server/.env)

| Variable | Description |
|---|---|
| `DATABASE_URL` | Prisma DB URL (default: `file:./dev.db`) |
| `JWT_SECRET` | Secret for signing JWTs |
| `TWILIO_ACCOUNT_SID` | From Twilio Console |
| `TWILIO_AUTH_TOKEN` | From Twilio Console |
| `TWILIO_PHONE_NUMBER` | Your Twilio SMS number |
| `ANTHROPIC_API_KEY` | From console.anthropic.com |
| `STRIPE_SECRET_KEY` | From Stripe Dashboard |
| `STRIPE_WEBHOOK_SECRET` | From Stripe CLI / webhook config |
| `STRIPE_STARTER_PRICE_ID` | Price ID for Starter plan |
| `STRIPE_GROWTH_PRICE_ID` | Price ID for Growth plan |
| `STRIPE_PRO_PRICE_ID` | Price ID for Pro plan |
| `GOOGLE_CLIENT_ID` | Google OAuth2 client ID |
| `GOOGLE_CLIENT_SECRET` | Google OAuth2 client secret |
| `GOOGLE_REDIRECT_URI` | `http://localhost:4000/api/google/callback` |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS` | Email for reputation alerts |
| `CLIENT_URL` | Frontend URL (default: `http://localhost:5173`) |

---

## Stripe Setup

1. Create 3 products in Stripe Dashboard: Starter ($49), Growth ($99), Pro ($199)
2. Copy each `price_xxx` ID into `.env`
3. For local webhook testing: `stripe listen --forward-to localhost:4000/api/stripe/webhook`

---

## AI Agents

| Agent | Trigger | Behavior |
|---|---|---|
| **Review Agent** | `POST /api/customers/:id/visit` | SMS after 2h → follow-up after 24h |
| **Winback Agent** | Daily cron (10 AM) | Texts customers at 30/60/90 day milestones |
| **Rebook Agent** | `POST /api/customers/:id/visit` | SMS immediately after visit |
| **Reputation Monitor** | Every 4h cron | Fetches Google reviews, emails on <4★ |

All messages are personalized by Claude before sending.

---

## CSV Import Format

Your customer CSV should have these columns (headers are flexible):

```
name, phone, email, last_visit
Jane Smith, +15551234567, jane@example.com, 2024-03-15
```
