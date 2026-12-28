# BriefReady

Clarity before commitment.

Phase 1 provides a local React status page and Express health endpoint. No AI provider or API key is needed.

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

## Verification

- `npm.cmd test` runs server/app.test.js on a temporary port.
- `npm.cmd run build` compiles the frontend into client/dist. Deployment and production API routing are pending.
- With both servers running, open http://127.0.0.1:3001/api/health and http://127.0.0.1:5173/api/health. Both should return `{"status":"ok","service":"BriefReady"}` with default settings.

## Credits

Aditya Kumar, Team Solve Together. OpenAI Codex assisted with scaffolding, code, tests and documentation. Dependencies are listed in package.json. No external AI service is called by the app.
