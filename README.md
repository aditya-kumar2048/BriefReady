# BriefReady

Clarity before commitment.

Phase 2 validates review requests. Analysis is unavailable until later phases. No AI provider or API key is needed.

## Local setup

Use Node.js 24 and npm. From the repository root in PowerShell run

```powershell
npm.cmd ci
npm.cmd run dev
```

Open http://127.0.0.1:5173 and look for **API connected**. Stop both processes with Ctrl+C.
For separate terminals use `npm.cmd run dev:server` and `npm.cmd run dev:client`.

## Configuration

Defaults work without a file. To change the API port, copy .env.example to .env in the root, edit PORT and restart both processes. Keep 5173 free for Vite. Shell variables take precedence. Keep secrets out of client code and VITE_ variables, which can be exposed to browsers.

## How it works

- client/src/main.jsx requests GET /api/health and displays the connection state. Reload to retry.
- client/vite.config.js loads React and Tailwind and forwards local /api requests to Express.
- server/port.js validates the port. server/index.js starts the listener.
- server/app.js defines the routes separately so tests can start an isolated server.

## Review API

Set MAX_REQUEST_LENGTH in the root .env and restart Express to override the default of 10000 Unicode code points. Use a positive safe integer. Whitespace counts toward the limit. The separate 128 KiB JSON body cap includes keys, escapes and whitespace and still applies if the character limit increases.

GET /api/health returns HTTP 200 and {"status":"ok","service":"BriefReady"}. This indicates API availability only.

POST /api/review accepts uncompressed application/json. Use UTF-8 and exactly one field, request, containing a string with at least one non-whitespace character. Validation preserves the decoded string including line endings and surrounding spaces. No client text is stored or logged by the application.

Try this with the dev servers running in another terminal.

```powershell
curl.exe -i http://127.0.0.1:3001/api/health
'{"request":"Build a portfolio."}' | curl.exe -i -H "Content-Type: application/json" --data-binary "@-" http://127.0.0.1:3001/api/review
```

Valid input reaches the service and currently returns HTTP 501.

```json
{"status":"error","error":{"code":"REVIEW_NOT_CONFIGURED","message":"The review engine is not configured."}}
```

All application errors use this envelope. Use the code for program logic. Future review success will use status "ok" and a data field. No review success is available yet.

| HTTP | Code | Meaning |
| --- | --- | --- |
| 400 | INVALID_REQUEST | Empty body, wrong shape, extra field or blank text |
| 400 | INVALID_JSON | Malformed JSON |
| 404 | NOT_FOUND | Unknown endpoint or method |
| 413 | REQUEST_TOO_LONG | Text exceeds the configured limit |
| 413 | BODY_TOO_LARGE | JSON exceeds 128 KiB |
| 415 | UNSUPPORTED_MEDIA_TYPE | Wrong content type or unsupported encoding |
| 500 | INTERNAL_ERROR | Unexpected server failure |
| 501 | REVIEW_NOT_CONFIGURED | Review engine unavailable |

## Backend flow

1. server/app.js mounts routes/api.js under /api. Only the review route parses JSON.
2. validators/review.js checks the exact object shape with Zod and counts characters.
3. controllers/api.js passes the unchanged string to services/review.js and formats responses.
4. services/review.js is the future entry point for extraction and evidence checks.
5. middleware/errors.js handles unmatched routes and errors, excluding stack traces and parser details.

## Verification

- `npm.cmd test` runs the health and review suites on temporary ports using default review limits.
- `npm.cmd run build` compiles the frontend into client/dist. Deployment and production API routing are pending.
- With both servers running, open http://127.0.0.1:3001/api/health and http://127.0.0.1:5173/api/health. Both should return `{"status":"ok","service":"BriefReady"}` with default settings.

## Credits

Aditya Kumar, Team Solve Together. OpenAI Codex assisted with scaffolding, backend architecture, validation, tests and documentation. Dependencies are listed in package.json. No external AI service is called by the app.
