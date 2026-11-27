# ADR 0006: Untrusted generated code runs only in a sandbox
Status: Accepted · Date: 2026-11-26

## Context
The system executes model-written code derived from untrusted inputs (screenshots, descriptions, retrieved docs). That combines untrusted content with a potential exfiltration channel.

## Decision
Generated code renders only in isolated environments: a container with no network, read-only FS, timeouts and memory caps (A1), hardened with hosted sandboxes, CSP and sandboxed iframes (A8). The exfiltration leg is cut by default.

## Consequences
Rendering is slower and more complex. Security claims are reported as measured attack-success rates with residual risk, never as "secure".
