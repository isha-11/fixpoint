# ADR 0004: Fixed workflow before an autonomous agent
Status: Accepted · Date: 2026-11-26

## Context
The repair task has a clear structure (generate → grade → repair). Autonomous tool selection adds cost and variance.

## Decision
Ship a deterministic evaluator-optimizer workflow first; evaluate an agentic variant with the same call budget (E06) before adopting it.

## Consequences
Simpler debugging and tracing. If E06 shows the agent wins beyond noise, a superseding ADR adopts it.
