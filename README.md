# E-Commerce Microservices Platform

Event-driven full-stack e-commerce platform built as a Turborepo + pnpm monorepo with **Express 5** microservices, **PostgreSQL (Prisma)**, **MongoDB (Mongoose)**, **Apache Kafka**, **Razorpay**, **Nodemailer**, and two **Next.js 15** applications (Storefront & Admin Dashboard).

## Architecture

- **Microservices (`apps/*`):**
  - `auth-service` (`:8003`) — Manual JWT (`HS256`) + `scrypt` authentication (`/auth/register`, `/auth/login`, `/auth/logout`, `/auth/me`) and admin user CRUD (`/users`) backed by PostgreSQL (`@repo/product-db`).
  - `product-service` (`:8000`) — Product & category catalog API backed by PostgreSQL (`@repo/product-db`), publishing `product.created` / `product.deleted` events to Kafka.
  - `order-service` (`:8001`) — Order history & 6-month revenue aggregation API backed by MongoDB (`@repo/order-db`), consuming `payment.successful` and publishing `order.created`.
  - `payment-service` (`:8002`) — Razorpay Order creation & signature verification (`/sessions/create-order`, `/sessions/verify-payment`) plus raw-body webhook handler (`/webhooks/razorpay`).
  - `email-service` — Kafka consumer sending transactional welcome & order confirmation emails via Nodemailer.
- **Frontends (`apps/client`, `apps/admin`):**
  - `client` (`:3002`) — Customer storefront, Zustand cart, custom Sign-In / Sign-Up, order history, and Razorpay Checkout.
  - `admin` (`:3003`) — Role-gated (`role === "admin"`) dashboard with Recharts analytics, product/category creation, order views, and user management.
- **Shared Packages (`packages/*`):** `@repo/product-db`, `@repo/order-db`, `@repo/kafka`, `@repo/types`, `@repo/typescript-config`, `@repo/eslint-config`.

## Setup

1. Install dependencies:
   ```bash
   pnpm install
   ```
2. Start Kafka (optional local cluster):
   ```bash
   docker compose -f packages/kafka/docker-compose.yml up -d
   ```
3. Configure environment variables (`DATABASE_URL`, `MONGO_URL`, `JWT_SECRET`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `NEXT_PUBLIC_RAZORPAY_KEY_ID`, `NEXT_PUBLIC_*_SERVICE_URL`).
4. Run Prisma migrations & seed an initial admin account:
   ```bash
   pnpm --filter @repo/product-db db:generate
   pnpm --filter @repo/product-db db:deploy
   pnpm --filter @repo/product-db db:seed
   ```
5. Start all services and apps:
   ```bash
   pnpm dev
   ```
