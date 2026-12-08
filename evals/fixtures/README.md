# Grader fixtures

Known-good and known-bad candidates for every grader and for the composite. `pnpm bench:validate` grades each one in the Docker sandbox and checks it against its expectation file. Acceptance (A1-M3) is 100% of expectations passing. `validate.report.docker.json` is the committed evidence, produced by a sequential run (`--concurrency 1`), so each grade time is a single grade.

```
evals/fixtures/
  <grader>/good/<name>.tsx + <name>.json   grader passes          (≥ 3 per folder)
  <grader>/bad/<name>.tsx  + <name>.json   grader fails           (≥ 3 per folder)
  composite/good/…                         composite ≥ 0.95 (the reference bar)
  composite/bad/…                          composite < 0.95
  composite/limits/…                       a known limitation, pinned (no default expectation)
  visual/refs/pricing.tsx                  reference page for the visual fixtures
  sample-dataset/                          one case (syn-0000) for trying bench:grade before v0.1.0
```

`<grader>` is one of `compile`, `render`, `a11y`, `visual`, `tokens`, `components`.

## Expectation file

```jsonc
{
  "description": "What the fixture tests, in one sentence.",
  "viewport": { "w": 1280, "h": 800 },        // optional (default 1280×800)
  "colorScheme": "dark",                      // optional (default light)
  "reference": "../refs/pricing.tsx",         // optional: rendered at the same viewport for the visual grader
  "expect": {
    "graders": { "tokens": { "applicable": false, "score": null } },  // pass / applicable / score (number or {min,max})
    "composite": { "max": 0.1 },
    "gatedBy": "content",                     // or null for "not gated"
    "checks": [                               // <grader>.<path>; [] maps over arrays; "report.<field>" reads the report
      { "path": "a11y.details.violations[].id", "op": "includes", "value": "label" }
    ]
  }
}
```

The folder sets a default expectation. A grader fixture in `good/` must pass that grader and one in `bad/` must fail it. A composite fixture must be ≥ 0.95 in `good/` and < 0.95 in `bad/`. The JSON adds more specific expectations. A fixture with no `reference` gets a not-applicable visual grader.

`limits/` fixtures pin behaviour the graders get wrong today, with an explicit expectation, so that a grader change that alters the behaviour fails the fixture and forces a second look. There is currently one limitation, and both `limits/` fixtures pin it. One unstyled div of filler text graded against a light, sparse reference (the h1/p hero, the login card) gets SSIM 0.93–0.94. With tokens and components not applicable, its composite is 0.96–0.97, above the reference bar. Graded against the dense pricing page (`composite/bad/lorem-div`), it gets 0.77.

Biome does not format or lint this folder: fixtures are graded test data, some are deliberately bad, and their exact bytes matter (e.g. the visual copies of the reference).
