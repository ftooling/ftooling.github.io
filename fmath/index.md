---
layout: product
slug: fmath
locale: en
---

<p class="product-lead">fmath is an exact math and formal verification add-on for fcode. Exact arithmetic, numeric checks and formal proof stay separate in its ledger.</p>

## Exact math and counterexamples

Arbitrary-precision integers, rationals and expressions evaluate without floating point. Rational-function identities get cross-multiplied proofs or a deterministic counterexample. Matrix, statistics and rational interval bounds help check small claims. Functions such as `sin` and `sqrt` stay `unknown` unless you opt into the SymPy AST bridge. A v0.1.0 limit: `Interval::pow_u32` can leave a negative lower bound for an even power across zero.

## Proof statuses and Lean 4

The SQLite ledger stores `unverified`, `checked_numeric`, `smt_unsat`, `qed_formal` and `refuted` as separate states. `qed_formal` needs a stored Lean 4 attempt that passed the fail-closed gate: no `sorry` or `admit`, at least one named theorem or lemma, only approved axioms such as `propext`, `Classical.choice` and `Quot.sound`, and no compile-time execution constructs. A Z3 `sat` model is a counterexample, never a proof.

## MCP server and fcode pack

The pack adds `/math` and `/prove` modes plus four panels: `proof_status_badge`, `proof_goals`, `claim_ledger` and `qed_actions`. The stdio MCP server exposes 11 schema-locked tools, including `eval_exact`, `check_equivalence`, `lean_check_proof`, `smt_check`, `export_proof_report` and `panel_snapshot`. It is listed on <a href="https://trackmcp.com/tool/ftooling--fmath" target="_blank" rel="noopener noreferrer">TrackMCP</a>.

## Install

The v0.1.0 release ships Linux `fmath` and `fmath-mcp` binaries, the `fmath-plugin` archive and `SHA256SUMS.txt`. Other platforms build from source with Rust 1.90+ (edition 2024). Put `fmath` and `fmath-mcp` on `PATH` before enabling the pack; the <a href="https://ftooling.dev/fcode/extensions" target="_self">fcode extensions guide</a> covers plugin loading. Source is on <a href="https://github.com/ftooling/fmath" target="_blank" rel="noopener noreferrer">GitHub</a> with <a href="https://github.com/ftooling/fmath/releases/download/v0.1.0/SHA256SUMS.txt" target="_blank" rel="noopener noreferrer">checksums</a>.
