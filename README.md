# Block Vote Verse (BlockVotes) âœ…

**Secure blockchain-based voting app** â€” frontend built with Vite + React + TypeScript (shadcn UI / Radix), backend data on Supabase, smart contracts with Solidity + Hardhat, wallet interactions via Ethers.js, and email notifications using Resend in Supabase Edge Functions.

---

## Table of contents

1. Project overview
2. Quick start (dev)
3. Environment variables & security âš ï¸
4. Frontend (build & scripts)
5. Backend (Supabase) and migrations
6. Smart contracts & deployment (Hardhat + Ethers)
7. Supabase Edge Functions (emails)
8. Tests & verification
9. Project structure
10. Technologies & libraries
11. Contributing, license, and support

---

## 1) Project overview ðŸ’¡

This repo implements a complete e-voting system:
- Frontend SPA (React + TypeScript) for companies and voters
- Supabase backend for auth, storage, and realtime DB (elections, candidates, voters, votes)
- Solidity `Voting` contract (one-person-one-vote enforcement) compiled and deployable with Hardhat
- Wallet integration (MetaMask) and on-chain interactions (ethers)
- Supabase Edge Functions (Deno) for sending emails (voting credentials and results) via Resend

This README documents setup, environment variables, build & deployment steps, and security notes.

---

## 2) Quick start (development) ðŸš€

Prerequisites:
- Node.js (>= 18 recommended)
- npm (or pnpm/yarn)
- Git
- (Optional) Supabase CLI for local dev and functions
- (Optional) Hardhat for contract tasks

Commands:

```bash
# Install dependencies
npm install

# Start frontend dev server (Vite)
npm run dev

# Lint (ESLint)
npm run lint

# Build for production
npm run build

# Preview a production build
npm run preview
```

The frontend runs at http://localhost:5173 by default.

---

## 3) Environment variables & security âš ï¸

Important: DO NOT commit secrets (private keys, service role keys, API keys) to the repository. Add them to `.env` locally and ensure `.gitignore` contains `.env` (this repo's `.gitignore` already does). If any secret is in the git history, rotate it immediately and remove it from history (use BFG or git-filter-repo) â€” contact your security policy owner.

Required environment variables (examples):

- VITE_SUPABASE_URL=https://cpnbycrbdudqssfgdtxv.supabase.co
- VITE_SUPABASE_PUBLISHABLE_KEY=<anon-public-key>
- VITE_SUPABASE_PROJECT_ID=<project-ref>
- SUPABASE_SERVICE_ROLE_KEY=<service-role-key>  # for server side functions/migrations (keep secret)
- RESEND_API_KEY=<resend_api_key>  # for sending emails from edge functions
- SEPOLIA_RPC_URL=https://sepolia.infura.io/v3/<project-id>
- PRIVATE_KEY=<deployer_private_key>  # only for deployment; do NOT commit
- ETHERSCAN_API_KEY=<etherscan_api_key>  # optional for contract verification
- ELECTION_NAME="My Election" (optional default)

Example .env (local):

```
VITE_SUPABASE_URL="https://cpnbycrbdudqssfgdtxv.supabase.co"
VITE_SUPABASE_PUBLISHABLE_KEY="your-anon-key"
SUPABASE_SERVICE_ROLE_KEY="your-service-role"
RESEND_API_KEY="..."
SEPOLIA_RPC_URL="https://..."
PRIVATE_KEY="0x..."
ETHERSCAN_API_KEY="..."
```

Security notes:
- Never add `.env` to commits. Use `git rm --cached .env` if needed to untrack the file, and rotate leaked keys.
- For CI secrets, use the provider's secret store (GitHub Secrets, GitLab CI, etc.)

---

## 4) Frontend (Vite + React) ðŸ”§

Key scripts in `package.json`:
- `dev` â€” run vite dev server
- `build` â€” production build
- `preview` â€” preview production build
- `lint` â€” run ESLint

Frontend highlights:
- React 18 + TypeScript
- UI: shadcn-ui + Radix primitives
- Styling: Tailwind CSS (see `tailwind.config.ts`)
- State & data fetching: `@tanstack/react-query`
- Auth & DB client: `@supabase/supabase-js` (generated types at `src/integrations/supabase`)
- Wallet & on-chain interactions: `src/lib/web3.ts` (ethers.js)

Important files:
- `src/main.tsx` â€” root bootstrap
- `src/App.tsx` â€” routes
- `src/integrations/supabase/client.ts` â€” Supabase client
- `src/lib/web3.ts` â€” wallet & contract helper functions

---

## 5) Backend (Supabase) & migrations ðŸ—„ï¸

This project uses Supabase (Postgres + Auth + Realtime). Schema and RLS policies are defined in `supabase/migrations/*.sql` and include tables for `companies`, `elections`, `candidates`, `voters`, `votes`, `blockchain_transactions`.

To initialize or migrate the database locally / in Supabase:
- Install `supabase` CLI: https://supabase.com/docs/guides/cli
- Login and set `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` in environment
- Run migrations or apply SQL via the CLI

Example:
```bash
supabase login
supabase projects list
# to run migrations or SQL use the CLI 'db' commands
```

Realtime/notifications:
- The app listens to realtime changes (e.g., votes) via Supabase channels (see `src/pages/company/Dashboard.tsx`).

---

## 6) Smart contracts & deployment (Hardhat + Ethers) â›“ï¸

Smart contract: `contracts/Voting.sol` (Solidity ^0.8.19)

Hardhat config: `hardhat.config.ts` (Solidity 0.8.19, sepolia network)

How to compile & deploy:

```bash
# Install dependencies
npm install

# Compile contracts with Hardhat (artifacts output under artifacts/)
npx hardhat compile

# Example deploy (the repo includes `contracts/scripts/deploy.ts`)
# Ensure SEPOLIA_RPC_URL and PRIVATE_KEY are set in your env
npx hardhat run --network sepolia contracts/scripts/deploy.ts

# Verify on Etherscan
npx hardhat verify --network sepolia <contractAddress> "Election name"
```

Notes:
- The deploy script uses `ethers.ContractFactory` and requires a valid PRIVATE_KEY and RPC URL.
- When interacting from the frontend, the user should connect MetaMask and switch to Sepolia (helper `switchToSepoliaNetwork` exists in `src/lib/web3.ts`).

---

## 7) Supabase Edge Functions (emails) âœ‰ï¸

Functions:
- `supabase/functions/send-election-results` â€” sends election results emails via Resend
- `supabase/functions/send-voting-credentials` â€” sends voting credentials

Deploy functions via Supabase CLI:

```bash
# from repo root (or functions folder)
supabase functions deploy send-voting-credentials --project-ref <project-ref>
supabase functions deploy send-election-results --project-ref <project-ref>
```

Environment for functions (server-side):
- `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY` must be set in the function's environment.

---

## 8) Tests & verification âœ…

Smart contract tests (if any):
- Run Hardhat tests: `npx hardhat test` (requires dependencies and a test file)

Frontend tests:
- No dedicated test runner is included by default; add `vitest` / `jest` if you want unit tests.

Quick checks:
- `npm run build` should succeed for the frontend
- `npx hardhat compile` should compile contracts

---

## 9) Project structure (selected) ðŸ“

- `contracts/` â€” Solidity contract(s) + deployment scripts
- `artifacts/` â€” build artifacts (solc output)
- `src/` â€” React frontend, components, pages
  - `src/integrations/supabase` â€” typed supabase client
  - `src/lib/web3.ts` â€” wallet/contract helpers
  - `src/pages` â€” company and voter UI
- `supabase/` â€” supabase functions and migrations
- `Ethereum/` & `Build/` â€” legacy/alternate contract artifacts and configs
- `public/` â€” static files
- `package.json` â€” scripts and dependencies

---

## 10) Technologies & libraries (detailed) ðŸ”¬

Frontend:
- React + TypeScript â€” single page application
- Vite â€” dev server & build tool
- Tailwind CSS â€” utility-first CSS
- shadcn-ui, Radix (@radix-ui/*) â€” accessible UI primitives
- @tanstack/react-query â€” server state & caching
- react-router-dom â€” routing
- lucide-react â€” icons

Backend/infra:
- Supabase â€” Postgres, Auth, Realtime, Edge Functions
- Resend â€” transactional email service (used in Edge Functions)

Blockchain:
- Solidity 0.8.19 â€” smart contracts
- Hardhat â€” development & deployment framework
- ethers.js â€” wallet & contract interaction

Dev tooling:
- TypeScript, ESLint, Tailwind, PostCSS, Vite

---

## 11) Contributing, license, and support ðŸ¤

- Please do not commit secrets. If you find sensitive info in the repo, rotate it and remove it from history.
- To contribute: fork the repo, create a feature branch, run the app and tests locally, open a pull request with clear description.
- License: please check repo root for license file or add one as appropriate.

---

## Quick commands summary

```bash
# dev
npm install
npm run dev

# build
npm run build
npm run preview

# compile contracts
npx hardhat compile

# run deploy script (set env vars)
node --no-warnings --loader ts-node/esm contracts/scripts/deploy.ts # or npx hardhat run --network sepolia contracts/scripts/deploy.ts

# supabase functions deploy
supabase functions deploy send-voting-credentials --project-ref <project-ref>
supabase functions deploy send-election-results --project-ref <project-ref>
```

---

If you'd like, I can:
- Add a CONTRIBUTING.md and SECURITY.md
- Remove or untrack the `.env` file from the repo and add instructions to rotate leaked keys (requires your confirmation)
- Open a PR that commits this README and pushes to GitHub (I can push to your remote if you confirm)

---

Maintainers: If you want me to proceed to commit this README and push to the repository, reply with "Proceed to commit & push" and confirm whether I should:

1) Commit directly to the default branch (e.g., `main`/`master`) OR
2) Create a new branch and open a PR for review.

---
### CI: Supabase migrations (what I added)

A GitHub Action is included at `.github/workflows/supabase-migrations.yml`. It runs on pushes to `main` and will:

- Install the Supabase CLI
- Run `supabase db push --project-ref <project-ref>` to apply migrations
- Optionally run `supabase/seed/seed.sql` if present

To enable the workflow you should set the following GitHub repository secrets (Repository Settings → Secrets & variables → Actions):

- `SUPABASE_ACCESS_TOKEN` (recommended for CI authentication)
- `SUPABASE_SERVICE_ROLE_KEY` (optional, for server-only operations)
- `RESEND_API_KEY` (for Edge Function email sending)
- `SEPOLIA_RPC_URL`, `PRIVATE_KEY`, `ETHERSCAN_API_KEY` — (if you want to automate contract deployment/verification in CI)

Note: the workflow uses your Supabase project ref `cpnbycrbdudqssfgdtxv` and `https://cpnbycrbdudqssfgdtxv.supabase.co` as the default `SUPABASE_URL` (you can change this in the workflow if needed).

> **Security reminder:** Do not store sensitive keys in your code. If sensitive values were ever committed, rotate them and consider scrubbing git history (BFG/git-filter-repo). If you want, I can help remove keys from history after your confirmation.

---
Â© Block Vote Verse
