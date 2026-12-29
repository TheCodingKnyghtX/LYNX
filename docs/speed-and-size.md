# Speed and size report

`npm run report:perf` compiles the seven examples and the club-events starter, then prints how long each takes to compile and how many bytes of HTML it produces (#19, item 5). Add `-- --json` for machine-readable output, or `-- --runs 5` for a quicker, noisier run.

Times depend on the machine, so only compare times measured on the same machine. Byte counts are the same everywhere, because the compiler's output is deterministic. `test/perf-report.js` (in `npm test`) checks that the report still covers every program and that its byte counts add up. It never checks times.

## What the columns mean

- **First ms**: the first compile of that file in a fresh process. The first file compiled pays for Node warming up, which is why `chess.lynx`, compiled first, looks slow here.
- **Median ms**: the middle of the timed runs, after warm-up runs. This is the number to compare.
- **HTML bytes** and **Gzip**: the page as written, and the page compressed the way a web server would send it.
- **CSS**, **Markup**, **Script**: where the bytes are. CSS is everything inside `<style>`, Script is everything inside `<script>`, and Markup is the rest (the document shell). The view itself is built by the script in the browser, so Markup stays near 290 bytes.

## Baseline (2026-12-29, `main` after PR #49)

LYNX 0.3.2 on Node 22.24.0, Linux, median of 50 runs after 5 warm-up runs.

| Program | Lines | First ms | Median ms | HTML bytes | Gzip | CSS | Markup | Script |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| chess.lynx | 249 | 11.16 | 1.03 | 31,446 | 10,139 | 4,751 | 292 | 26,403 |
| component-dashboard.lynx | 105 | 2.72 | 0.38 | 16,667 | 5,667 | 1,656 | 291 | 14,720 |
| counter.lynx | 70 | 1.19 | 0.16 | 15,324 | 5,313 | 1,761 | 279 | 13,284 |
| events-and-forms.lynx | 51 | 1.00 | 0.15 | 14,990 | 5,153 | 956 | 288 | 13,746 |
| keyboard-tester.lynx | 260 | 1.92 | 0.57 | 24,500 | 7,635 | 4,661 | 287 | 19,552 |
| plugin-toolkit.lynx | 44 | 0.99 | 0.14 | 16,252 | 5,644 | 1,658 | 291 | 14,303 |
| todo.lynx | 63 | 0.81 | 0.15 | 15,311 | 5,237 | 1,439 | 281 | 13,591 |
| starters/club-events | 63 | 1.19 | 0.22 | 15,522 | 5,403 | 1,071 | 288 | 14,163 |

## What the numbers say

- **Compile speed is not a problem.** Every program compiles in about a millisecond or less once Node is warm, and the largest example (`chess.lynx`, 249 lines) takes about 1 ms. Nothing here calls for compiler speed work in 0.4.0.
- **Most of every page is the fixed runtime.** A one-line page (`view:` with a single `p:`) is 13,401 bytes, 12,544 of them script. That fixed script is 40% (chess) to 84% (events-and-forms) of each page above. Pages are 15 to 31 KB, about 5 to 10 KB gzipped, so they are small for the web today. If size ever matters, the runtime is where to look first, for example leaving out runtime helpers a page doesn't use. That would be a change to generated output, so it needs its own issue and owner approval.
- **Renderer speed in the browser** is not measured here. Per #19, the page renderer is only sped up where the real-browser tests show a problem, such as focus jumping during updates.
