# BriefReady

Clarity before commitment.

[Phase 7 audit, test evidence and deployment preflight](QUALITY-AUDIT.md)

BriefReady provides a responsive React workspace. Paste a client request or choose an example, remove confidential details and select Analyse request. Filter requirements and edit the brief, questions and checklist. Edit updates the in-memory draft as you type. Done returns to viewing. Restore resets only the current section. Changes never rewrite source evidence or imply approval. Copy a section or the complete review before leaving. If clipboard access fails, use the selected text in the manual-copy dialog. Results remain in memory until reload. Changing the input preserves the previous review with a warning.

## Local setup

Use Node.js 24 and npm 11. Run `npm.cmd ci` in the repository root. If .env does not exist, copy .env.example to .env. Keep existing values when upgrading. Obtain a key from [Google AI Studio](https://aistudio.google.com/apikey) and for local development enter it only in the root .env. Never use a VITE_ variable for credentials or commit the file.

| Setting | Default | Purpose |
| --- | --- | --- |
| PORT | 3001 | Express listener |
| MAX_REQUEST_LENGTH | 10000 | Positive integer, Unicode code points |
| AI_PROVIDER | gemini | Only supported adapter |
| GEMINI_API_KEY | unset | Required for extraction |
| GEMINI_MODEL | gemini-3.1-flash-lite | Stable Flash-Lite model supporting structured output |
| AI_TIMEOUT_MS | 30000 | Total generation deadline, integer 100 to 120000 |

Run `npm.cmd run dev` and open http://127.0.0.1:5173. Stop with Ctrl+C. Separate terminals can use `npm.cmd run dev:client` and `npm.cmd run dev:server`. Node loads root .env on server startup. Shell values take precedence. Restart after changes. Vite reserves 5173 and proxies /api to Express.

## Privacy

**Do not paste sensitive or confidential information.** Valid submissions are sent to Google Gemini for processing when configured. The request form warns users before submission. Review Google's [terms](https://ai.google.dev/gemini-api/terms) and applicable account settings first. Provider processing may consume quota or incur charges. The application does not persist or log client text. The API returns original text so treat responses as private too.

## API

GET /api/health returns HTTP 200 and `{"status":"ok","service":"BriefReady"}`. This checks Express only.

## Phase 4 review contract

POST /api/review still accepts exactly one nonblank string in JSON, for example
`{"request":"Build a bakery homepage ASAP. Add a contact form. No checkout."}`.
Use uncompressed application/json. Whitespace counts toward the configured character limit. A separate 128 KiB limit applies to the whole body.

See [complete offline example](review-example-offline.json) for the current HTTP 200 response. It uses explicit test suggestions based on the synthetic live observations. The [original Phase 4 live capture](review-example.json) predates a sentence boundary fix. Its false alarm about the contact form is covered by a regression test. Neither file is read by the running service.

The response has status "ok" and data with stage "review", originalRequest, confirmed, unclear, missing, rejected, clarificationQuestions, brief, checklist and processing. No user has approved these results. Use processing.completed only for pipeline completion. No semantic guarantee is made.

- server/review/evidence.js compares literal strings without normalization. Offsets include every occurrence, even overlapping ones. JavaScript source.slice(start, end) returns the exact evidence using zero-based UTF-16 units with an exclusive end. Invalid evidence is suppressed. Rejected statements are untrusted suggestions only.
- classify.js assigns stable IDs from category, statement and evidence. It checks surrounding qualifiers, restrictions, exclusions, optional and vague language, numerical changes, ordered terms and basic conflicts. Supported exclusions are kept separate. More than 20 matches require review. Identical suggestions collapse conservatively. Exact quotes can still be misinterpreted.
- Genuine Phase 3.1 regression: in "Build a bakery homepage ASAP. No checkout." the quote "Build a bakery homepage" cannot support "The project consists only of a homepage". Appending a period to that quote also fails literal matching.
- decisions.js uses category coverage and project keywords to select open questions. Missing means no supported candidate covers the decision. The model may have missed a detail. The same question links all related IDs. Scope, timing, constraints and core functionality default to high priority, design, content and ownership to medium, explicit preferences to low.
- brief.js copies only confirmed quotations into editable sections. Scope, deliverables, features and explicit project-type work orders can enter the unchecked checklist. Unresolved rows carry "To be confirmed" and link to questions by ID. The same questions and checklist are exposed at the top level and inside the brief. No further generation call occurs.

Rules are English-language heuristics. They can miss conflicts, accept misleading fragments or hold correct paraphrases for review. Human approval is required before relying on a draft. Exact quoting alone cannot prove meaning. Treat all fields as untrusted text, including originalRequest, and avoid rendering raw HTML.

### Internal extraction format

The Gemini result is parsed before review. Candidates contain exactly category, statement, suggestedStatus, evidence and ambiguityReason. Allowed categories are project_type, objective, deliverable, scope, feature, technical_constraint, budget, deadline, content, responsibility, acceptance_criteria and exclusion. Each statement is nonblank. Suggested statuses are model proposals only.

| suggestedStatus | evidence | ambiguityReason |
| --- | --- | --- |
| confirmed | Exact quote requested | null |
| unclear | Exact quote requested | Nonblank explanation |
| missing | null | null |

Zod checks shape, nonblank strings and null rules. Up to 50 candidates, 1200 UTF-16 units per text field, 8192 generated tokens and 64 KiB of generated JSON text. Empty arrays are allowed for unrelated input. Schema validation cannot prove source matches, meaning, completeness or resistance to prompt injection. Treat all output as untrusted. Human review remains necessary. Review is deterministic after extraction.

Errors follow `{"status":"error","error":{"code":"AI_TIMEOUT","message":"Extraction timed out."}}`.

| HTTP | Codes |
| --- | --- |
| 400 | INVALID_REQUEST, INVALID_JSON |
| 404 | NOT_FOUND |
| 413 | REQUEST_TOO_LONG, BODY_TOO_LARGE |
| 415 | UNSUPPORTED_MEDIA_TYPE |
| 422 | AI_BLOCKED |
| 429 | REVIEW_BUSY (local capacity), AI_RATE_LIMIT (quota or rate limit) |
| 500 | INTERNAL_ERROR |
| 501 | REVIEW_NOT_CONFIGURED (missing key) |
| 502 | AI_AUTH, AI_PROVIDER_ERROR, AI_EMPTY, AI_TRUNCATED, AI_TOO_LARGE, AI_INVALID_OUTPUT |
| 503 | AI_CONFIG_INVALID, AI_MODEL_UNAVAILABLE |
| 504 | AI_TIMEOUT |

## Architecture

1. server/index.js starts app.js. routes/api.js applies body limits and validators/review.js checks input.
2. controllers/api.js calls services/review.js, which retains the decoded original string and runs the review pipeline.
3. services/extraction.js selects the adapter and enforces a deadline. Adapters implement generate({ input, instruction, schema, signal }) returning JSON text.
4. ai/gemini.js uses the official @google/genai SDK with ai/prompt.js as a separate system instruction. No tools are enabled. services/extraction.js shares one retry across transient upstream 502/503 errors (250 ms delay) and malformed JSON or schema-invalid output (fresh generation). At most two calls share the original deadline. Both outputs must independently pass validation to be usable. No invalid content is sent back to the model. Cancellation cannot guarantee remote processing stops.
5. ai/schema.js supplies the structured output schema and independently parses and validates responses. middleware/errors.js returns public errors without parser content or stack traces.

## Verification

Run `npm.cmd test` for offline Vitest HTTP tests. Gemini responses are mocked or credentials removed. Run `npm.cmd run build` to compile client/dist. Deployment is pending.

With dev servers running, check both health URLs at http://127.0.0.1:3001/api/health and http://127.0.0.1:5173/api/health. The following optional PowerShell request uses real quota when configured.

```powershell
'{"request":"Build a bakery homepage. No checkout."}' | curl.exe -i -H "Content-Type: application/json" --data-binary "@-" http://127.0.0.1:3001/api/review
```

## Browser verification

Stop other dev servers before these checks. With Microsoft Edge installed, run from the repository root using the default input limit.

- `node scripts/browser.mjs` runs offline UI checks with Playwright Core. Fixture requests are confined to test scripts. It writes empty-state and editing screenshots and simulates successful and blocked clipboard access without changing the system clipboard. See [desktop editing](screenshots/editing-desktop.png) and [mobile editing](screenshots/editing-mobile.png).
- `node --env-file=.env scripts/browser.mjs --live` starts the API, submits the synthetic bakery example once through the browser and saves the result at both sizes. This consumes Gemini quota. A provider failure fails the check.
- See [desktop](screenshots/review-desktop.png) and [mobile](screenshots/review-mobile.png) captures. The mobile check uses a narrow Edge viewport.

## Production deployment on Vercel

Use Node 24.x and npm 11. For a clean checkout run `npm ci`, `npm test` and `npm run build` at the repository root. On Windows use npm.cmd if PowerShell restricts script execution. No key is needed for the offline tests or static build. The production app needs Gemini credentials for valid reviews.

1. Check that GitHub main contains vercel.json, api/[route].js, the audit folder, client, server, scripts, screenshots and the lockfile. Never publish .env, node_modules, client/dist, private logs or .vercel.
2. In [Vercel New Project](https://vercel.com/new), connect GitHub, grant access to this repository and import aditya-kumar2048/BriefReady. Use the repository root (./), production branch main and Vite preset. Do not select client as the root.
3. The checked-in vercel.json selects npm ci, npm run build, client/dist and a 60-second maximum duration for api/*.js. Node 24.x is pinned in package.json. Use matching dashboard settings. The default 30-second application deadline leaves room for startup and response handling. Keep it below the function limit.
4. Before the first deployment set Production variables AI_PROVIDER=gemini, GEMINI_MODEL=gemini-3.1-flash-lite, AI_TIMEOUT_MS=30000, MAX_REQUEST_LENGTH=10000 and GEMINI_API_KEY as a sensitive secret. PORT is local only. Leave credentials out of VITE_ variables. Add a separate Preview key only for trusted previews if needed. Redeploy after changes. MAX_REQUEST_LENGTH is read at build time for the counter and at runtime for validation.
5. Deploy and verify the public HTTPS production URL in a signed-out browser. Use the assigned production domain, not a dashboard or protected preview link. Confirm judge access without exposing other projects or billing details.

The static frontend uses relative /api requests. Vercel routes the one-segment API paths to api/[route].js, which exports the Express app without starting server/index.js. Keep API routes separate from SPA fallbacks. No separate backend URL or cross-origin permissions are needed. Vite's proxy is development only.

### Mandatory production checks

- `node scripts/production.mjs` after the build runs a local Edge check against static files and the Express export with the key disabled. This does not simulate Vercel infrastructure.
- After deployment run `node scripts/production.mjs https://YOUR-PRODUCTION-DOMAIN` with the actual origin. This uses one real review submission, can consume Gemini quota and writes a synthetic test string to the clipboard. It checks the homepage, health (200), invalid JSON field value (400), live Android analysis, evidence categories, exclusion safety, editable checklist and native clipboard. A successful review demonstrates usable runtime credentials. No endpoint returns credential values.
- Mandatory Android case from audit/scenarios.js: “Build an Android app. Add daily reminders if funding allows. No ads.” Require Android scope, conditional reminders outside committed tasks and ads excluded. Preserve any failure status. Both Phase 7 Android attempts failed. Do not infer a production success from offline fixtures.
- Also check the salon input with trailing LF, view all sections, edit a draft and question, copy the combined review, restore and confirm no new network request. Check the mobile layout. Record the domain, deployed commit and real results before claiming availability.

### Public API protection

The application shares 10 valid review starts per rolling minute and 3 concurrent reviews per process. A capacity rejection returns HTTP 429 with Retry-After. Every instance has independent memory, cold starts reset counters, rejected malformed traffic bypasses this limiter, and one review may make two upstream calls. This cannot enforce a global project budget. Before public sharing check [Gemini project quota](https://ai.google.dev/gemini-api/docs/rate-limits), restrict the key to the required API, monitor usage and check [Vercel WAF rate limiting](https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting) availability for POST /api/review on the current plan. Avoid enabling paid options without approval. Provider project quotas apply across keys. Avoid sharing secrets with untrusted fork previews.

### Limitations and Round 3

Network and model failures remain possible. The rules use conservative English heuristics. Exact evidence does not guarantee correct interpretation. Review all commitments with the client. Edits are in memory and clipboard access depends on browser permissions. [Quality audit](QUALITY-AUDIT.md) records offline and live results separately.

Reserved for Round 3 are interactive source highlighting linked to individual requirements, dependency-aware question prioritisation and a transparent brief readiness indicator. Checklist completion measures tasks only.

## Credits

The workspace bundles Inter via Fontsource and uses Lucide React icons. Codex assisted with frontend implementation, SVG illustration and browser tests.

Aditya Kumar, Team Solve Together. OpenAI Codex assisted with architecture, implementation, prompt design, tests and documentation. Google Gemini provides model inference via the official SDK. Dependencies are listed in package.json.
