# site-builder

A local web app where a user fills in a five-step wizard and an AI model
writes a complete static website, which is checked and built in a Docker
sandbox, previewed and downloaded.

## Rules

- Stack: SvelteKit (Node adapter), TypeScript strict, zod, Vitest.
- No site templates. The AI writes every generated site from scratch.
- One user, no accounts, no database. Runs are saved to data/runs/<id>/.
- Bind all servers to loopback only.
- The AI key is server-only. Never log it or send it to the browser or
  sandbox.
- Treat the user's brief and all AI output as untrusted.
- Check current official docs before using a library. Pin exact versions.
- Build only what the current step asks. No extra features.
- Every step ends with `npm run check` and `npm test` passing. Show me
  the real output, list what you changed, commit as "step N" and stop.
- If something blocks you, say so. Never fake a result, skip a test or
  weaken a check.
