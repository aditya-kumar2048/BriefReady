# BriefReady

Clarity before commitment.

Phase 3 returns unverified extraction candidates. The React page checks API health only.

## Local setup

Use Node.js 24 and npm. Run `npm.cmd ci` in the repository root. If .env does not exist, copy .env.example to .env. Keep existing values when upgrading. Obtain a key from [Google AI Studio](https://aistudio.google.com/apikey) and enter it only in the root .env. Never use a VITE_ variable for credentials or commit the file.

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

**Do not paste sensitive or confidential information.** Valid submissions are sent to Google Gemini for processing when configured. The eventual frontend must show this warning before submission. Review Google's [terms](https://ai.google.dev/gemini-api/terms) and applicable account settings first. Provider processing may consume quota or incur charges. The application does not persist or log client text. The API returns original text so treat responses as private too.

## API

GET /api/health returns HTTP 200 and `{"status":"ok","service":"BriefReady"}`. This checks Express only.

POST /api/review accepts uncompressed application/json. Use UTF-8 with exactly one nonblank string field, request. Whitespace counts. The separate 128 KiB JSON limit includes keys and escaping. Example input and illustrative HTTP 200 shape follow.

```json
{"request":"No checkout."}
```

```json
{
  "status":"ok",
  "data":{
    "stage":"extraction",
    "verified":false,
    "originalRequest":"No checkout.",
    "candidates":[
      {"category":"exclusion","statement":"No checkout.","suggestedStatus":"confirmed","evidence":"No checkout.","ambiguityReason":null}
    ]
  }
}
```

Candidates contain exactly the five fields shown. Allowed categories are project_type, objective, deliverable, scope, feature, technical_constraint, budget, deadline, content, responsibility, acceptance_criteria and exclusion. Each statement is nonblank. Suggested statuses are model proposals only.

| suggestedStatus | evidence | ambiguityReason |
| --- | --- | --- |
| confirmed | Exact quote requested | null |
| unclear | Exact quote requested | Nonblank explanation |
| missing | null | null |

Zod checks shape, nonblank strings and null rules. Up to 50 candidates, 1200 UTF-16 units per text field, 8192 generated tokens and 64 KiB of generated JSON text. Empty arrays are allowed for unrelated input. Schema validation cannot prove source matches, meaning, completeness or resistance to prompt injection. Treat all output as untrusted. Human review remains necessary. Evidence verification, classification and brief generation are pending.

Errors follow `{"status":"error","error":{"code":"AI_TIMEOUT","message":"Extraction timed out."}}`.

| HTTP | Codes |
| --- | --- |
| 400 | INVALID_REQUEST, INVALID_JSON |
| 404 | NOT_FOUND |
| 413 | REQUEST_TOO_LONG, BODY_TOO_LARGE |
| 415 | UNSUPPORTED_MEDIA_TYPE |
| 422 | AI_BLOCKED |
| 429 | AI_RATE_LIMIT (quota or rate limit) |
| 500 | INTERNAL_ERROR |
| 501 | REVIEW_NOT_CONFIGURED (missing key) |
| 502 | AI_AUTH, AI_PROVIDER_ERROR, AI_EMPTY, AI_TRUNCATED, AI_TOO_LARGE, AI_INVALID_OUTPUT |
| 503 | AI_CONFIG_INVALID, AI_MODEL_UNAVAILABLE |
| 504 | AI_TIMEOUT |

## Architecture

1. server/index.js starts app.js. routes/api.js applies body limits and validators/review.js checks input.
2. controllers/api.js calls services/review.js, which retains the decoded original string and marks results unverified.
3. services/extraction.js selects the adapter and enforces a deadline. Adapters implement generate({ input, instruction, schema, signal }) returning JSON text.
4. ai/gemini.js uses the official @google/genai SDK with ai/prompt.js as a separate system instruction. No tools are enabled. Only upstream 502 or 503 may retry once after 250 ms within the deadline. Cancellation cannot guarantee remote processing stops.
5. ai/schema.js supplies the structured output schema and independently parses and validates responses. middleware/errors.js returns public errors without parser content or stack traces.

## Verification

Run `npm.cmd test` for offline Vitest HTTP tests. Gemini responses are mocked or credentials removed. Run `npm.cmd run build` to compile client/dist. Deployment is pending.

With dev servers running, check both health URLs at http://127.0.0.1:3001/api/health and http://127.0.0.1:5173/api/health. The following optional PowerShell request uses real quota when configured.

```powershell
'{"request":"Build a bakery homepage. No checkout."}' | curl.exe -i -H "Content-Type: application/json" --data-binary "@-" http://127.0.0.1:3001/api/review
```

## Credits

Aditya Kumar, Team Solve Together. OpenAI Codex assisted with architecture, implementation, prompt design, tests and documentation. Google Gemini provides model inference via the official SDK. Dependencies are listed in package.json.
