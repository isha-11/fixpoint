# ADR 0003: Deterministic graders first; calibrated judges only
Status: Accepted · Date: 2026-11-26

## Context
UI output can be verified objectively (compiles, renders, accessibility rules, token usage, component usage, visual similarity). LLM judges are cheaper to build but drift and need calibration.

## Decision
Primary graders are deterministic. Visual similarity is chosen by measured agreement with human ranking (E02). Any LLM judge is calibrated against human labels with agreement reported, and is never the sole gate.

## Consequences
Higher upfront cost (render harness, fixtures). Grader correctness is itself tested with known-good/known-bad fixtures. Grader changes bump `graderVersion`.
