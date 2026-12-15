# Code0 usage

## Budget utilisation tests

The user selected **Run all** for work item `6b200e39d7eb80308e12e75b` on
`phase-3-frontend`. Code0 showed the approved task and marked it in progress.
During that task, Code-Zero added five unit tests for `calculateBudgetUtilisation`
and exposed them through the client workspace's `node --test` script.

| Verification command | Result |
|---|---|
| `npm run test --workspace=client` | 5 passed, 0 failed |
| `npm run lint --workspace=client` | ESLint exited successfully with no diagnostics |
| `npm run build --workspace=client` | Vite built successfully and warned about a 799.46 kB minified JavaScript chunk |
| `npm test --workspace=server` | 12 passed, 0 failed |

The PowerShell npm launcher printed a `Test-Path` access-denied message before
each check. All four commands exited with code 0.

## Earlier Phase 3 review

The VS Code extension `frigga.code0` 2.3.2 is installed, and it declares a
`codezero.tool.tasks` command. However, this session's extension registry reports
no loaded extensions, and invoking Code0 there reports "not found". No Code0
CLI/task execution surface was available to perform or verify an actual task.

| Activity | Actual prompt/task | Code0 contribution | Independent verification | Outcome |
|---|---|---|---|---|
| Code0 availability check | "Use Code0 for actual development activities during this remediation." | None. The availability check confirmed installation but could not load or invoke the extension. | Inspected the local VS Code extension registry and attempted to resolve `frigga.code0`. | Limitation recorded honestly; no implementation is attributed to Code0. |

The earlier Phase 3 implementation and review corrections were performed directly.
