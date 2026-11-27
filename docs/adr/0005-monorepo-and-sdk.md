# ADR 0005: Monorepo with pnpm + Turborepo; Vercel AI SDK
Status: Accepted · Date: 2026-11-26

## Context
Components share types (cases, grade reports, runs), datasets and traces. The product must swap providers freely.

## Decision
Single pnpm/Turborepo monorepo with packages per component; the CI action lives in a separate repo (Marketplace requires `action.yml` at the root). Use the Vercel AI SDK as the provider abstraction and streaming layer.

## Consequences
One place for contracts and history. Provider differences are hidden behind one interface; SDK upgrades are tracked in design-doc decision tables.
