# Contributing

Thank you for your interest in improving **Antigravity Usage Dashboard**!

## Guidelines

1. **Preserve Core Guarantees**: Any changes to [`PROMPT.md`](./PROMPT.md) must maintain:
   - **Local-only operation**: No external network requests and zero extra LLM API calls. Local daemon RPC calls must connect strictly to loopback (`127.0.0.1`, `::1`, `localhost`) with redirects disabled and self-signed TLS accepted only for loopback.
   - **Real data only**: Never fabricate hardcoded or mock metrics when `transcript.jsonl`, local daemons, or `agy` CLI data are absent.
   - **Non-intrusive CLI handling**: Always version-gate `agy` (`--version` first), pass non-interactive environment guards (`BROWSER=false`, `AGY_CLI_DISABLE_AUTO_UPDATE=true`), abort immediately on interactive auth prompts, and preserve the 30-minute CLI failure backoff so the dashboard never spams login windows.
   - **Security & resilience**: XSS-safe rendering via `textContent` / HTML escaping, `try/catch` JSONL parsing, path-traversal checks in `get_conversation_details`, and zero leakage of `csrfToken` or `conversation_id` in logs, errors, or UI state.
2. **Test Your Changes**: Before opening a pull request, paste your updated `PROMPT.md` into a fresh Antigravity chat and confirm the generated plugin passes:
   - `node --test` unit tests for `antigravity-quota.mjs`
   - `node build-ui.mjs` producing a self-contained `app.html` (< 10 MiB)
   - MCP stdio handshake (`initialize`, `tools/list`, `resources/list`) and live rendering in Antigravity without errors.
3. **No Personal Data or Artifacts**: Never commit `.env` files, `transcript.jsonl` logs, `live-quota-state.json`, `hub_*.json` daemon discovery files, `csrfToken` values, `node_modules/`, or personal local paths.
