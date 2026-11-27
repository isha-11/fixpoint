# ADR 0002: Free and local models only; paid reference for experiments
Status: Accepted · Date: 2026-11-26

## Context
The benchmark and product should be reproducible by anyone at zero cost, and model choice should be an evaluated variable, not a dependency.

## Decision
Product, demo and benchmark use free tiers and local models only. One paid frontier model may appear as a reference line in experiments, behind `PAID_REFERENCE=1` with an enforced budget. Experiments pin model IDs; fallback chains are app-mode only.

## Consequences
We need a provider adapter, model registry, response cache, rate limiter with persisted quotas and a resumable runner. Free tiers may train on prompts, so no personal data is sent and the demo discloses this. Model churn is handled by dated registry entries and leaderboard reruns.
