# Doc-accuracy pass — checklist

Use this when you want a structured audit, not a vibes-based reading. Walk through it for each doc in scope.

## 1. Inventory the claims

Read the doc end-to-end. As you go, extract every factual claim into a working list. Categories:

- [ ] File paths and line numbers
- [ ] Function / class / constant names
- [ ] DB schema names (tables, columns, indexes)
- [ ] Counts and statistics
- [ ] Model names and versions
- [ ] PR / issue / commit references
- [ ] External URLs (specs, docs, papers)
- [ ] Behavior descriptions ("runs N concurrent calls", "falls back to X")
- [ ] Configuration / environment variable names
- [ ] Cost / latency / scoring numbers

Don't extract opinions, prose framing, or design rationale. Those are subjective; the audit is about verifiable facts.

## 2. Verify each claim

For each entry above, find the source-of-truth. The fastest method per type:

| Claim type | How to verify |
|---|---|
| File path | `ls` or `find` |
| Line number | Read the file at that line; confirm the cited code is still there |
| Function name | `grep -rn 'def function_name\|function_name =\|class ClassName'` |
| Constant value | `grep -rn '_CONSTANT_NAME = '` |
| DB schema | `sqlite3 db.sqlite '.schema table_name'` |
| Row counts | Live `sqlite3` query |
| Behavior | Read the function; trace the call path |
| PR / issue | `gh pr view N` or `gh issue view N`; confirm number → described change |
| External URL | `curl -sI URL | head -1` for a 200; ideally also read the destination |

Mark each: ✓ verified, ✗ wrong, ? can't determine.

## 3. Triage the ✗ findings

For each wrong claim:

- [ ] Is the fact wrong, or is the framing wrong?
- [ ] What's the current correct value?
- [ ] Where else in the doc set does this claim appear? (Drift propagates — grep the whole `docs/` tree.)
- [ ] Was this claim originally sourced from another doc? (If yes, that doc is also wrong.)

## 4. Check authorship before rewriting

Before touching any passage in the ✗ list, check who wrote it last — see **Protecting human edits** in `SKILL.md` for the full rule.

- [ ] `git log -1 --format='%an <%ae>' -- <file>` (or `git blame -L <start>,<end> <file>` for a specific paragraph)
- [ ] Bot/agent commit → normal rules apply, rewrite freely once verified
- [ ] Human commit + claim still true → leave the wording alone, even if you'd phrase it differently
- [ ] Human commit + claim now false → don't silently rewrite; flag it for the human to reconcile instead

## 5. Source-of-truth ordering

Fix in this order — not doc-by-doc, but source-of-truth-by-source-of-truth:

1. **Code-level facts first** (line numbers, function names, constants). Update every doc reference.
2. **DB-level facts** (schema, counts). Update every doc reference.
3. **Behavior descriptions.** These are the ones most likely to have been right *before* a refactor and wrong *after.*
4. **Cross-references between docs.** If you renamed a chapter, update every link.
5. **Prose framing.** Only after the underlying facts are right.

## 6. Re-verify after edit

A find-and-replace can introduce new drift:

- [ ] Re-grep for every name you renamed
- [ ] Re-query any number you changed
- [ ] Re-build the docs site (mkdocs build, etc.) and check for broken links
- [ ] Grep changed chapters for relative links pointing outside the docs directory (`](\.\./`) — any target outside `docs_dir` should be an absolute GitHub URL, not a relative path (see Output conventions in `SKILL.md`); confirm each one resolves to a file that actually exists
- [ ] Spot-check 3–5 random claims you didn't touch — sometimes adjacent claims drift together

## 7. Triple-check before commit

Specifically:

- [ ] Any claim you trusted because "the original doc said so" — verify it independently
- [ ] Any number that ends in a round value (100, 1000, 10K) — those are often stale rounding
- [ ] Any PR reference — confirm the PR number matches the described change
- [ ] Any line number — open the file at that exact line, confirm
- [ ] Search for any team-member names left in by accident

## 8. Commit, then open a PR

- Do this on a non-default branch, checked out before step 1 — never commit directly to the default branch, never merge automatically. See "Work on a branch, land as a PR" in `SKILL.md`.
- One commit per logical fix (or one big commit with a detailed message — your call, but make the diff legible)
- In the commit message, name the original-sin doc that propagated the drift (if there was one). Helps the next person triage.
- Open the PR; a human reviews and merges it. That's the gate, not the commit.

---

## The parallel-agent pattern

For audits across many docs (more than ~3 — same threshold `SKILL.md` and `/audit-handbook` use), don't audit sequentially — spawn parallel agents.

### Brief for each agent

```
Audit <doc-path> against the codebase at <repo-root>.

For every factual claim (file paths, line numbers, function names,
constants, DB stats, model names, PR/issue refs, behavior descriptions),
verify against the actual code or DB.

Output a table:
  | Claim | Verdict (✓/✗/?) | Evidence |

Do not edit anything. Do not propose fixes. Report only.
```

### Aggregation

The main thread receives N reports. Process:

1. De-dupe claims that appear in multiple docs
2. Note when the same claim is verified differently across docs (= drift)
3. Identify the source-of-truth doc that propagated the most drift
4. Fix that one first

This pattern surfaced dozens of drift findings in a real multi-chapter handbook audit that a single-thread pass would have missed.
