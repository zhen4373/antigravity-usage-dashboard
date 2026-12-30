# Contributing

Thank you for your interest in improving **Antigravity Usage Dashboard**!

## Guidelines

1. **Preserve Core Guarantees**: Any changes to [`plugin/`](./plugin/), [`install.mjs`](./install.mjs), or [`PROMPT.md`](./PROMPT.md) must maintain:
   - **Local-only operation**: No external network requests and zero extra LLM API calls. Local daemon RPC calls must connect strictly to loopback (`127.0.0.1`, `::1`, `localhost`) with redirects disabled and self-signed TLS accepted only for loopback.
   - **Real data only**: Never fabricate hardcoded or mock metrics when `transcript.jsonl`, local daemons, or `agy` CLI data are absent.
   - **Non-intrusive CLI handling**: Always version-gate `agy` (`--version` first), pass non-interactive environment guards (`BROWSER=false`, `AGY_CLI_DISABLE_AUTO_UPDATE=true`), abort immediately on interactive auth prompts, and preserve the 30-minute CLI failure backoff so the dashboard never spams login windows.
   - **Security & resilience**: XSS-safe rendering via `textContent` / HTML escaping, `try/catch` JSONL parsing, path-traversal and symlink-containment checks in `scanTranscripts` and `get_conversation_details`, and zero leakage of `csrfToken` or `agy` CLI `conversation_id` in logs, errors, or UI state.
   - **Reproducible UI bundle**: Whenever you modify `plugin/src/app.js` or `plugin/src/app.css`, run `npm run build` inside `plugin/` and commit the updated `plugin/app.html` so CI's reproducible build check passes.
2. **Test Your Changes**: Before opening a pull request, run:
   ```bash
   cd plugin && npm ci && npm test && npm run build
   cd .. && node install.mjs --dir=/tmp/test-usage-dashboard --lang=en
   node install.mjs --dir=/tmp/test-usage-dashboard --uninstall --purge-data
   ```
3. **No Personal Data or Artifacts**: Never commit `.env` files, `plugin/mcp_config.json`, `plugin/.data/`, `transcript.jsonl` logs, `live-quota-state.json`, `hub_*.json` daemon discovery files, `csrfToken` values, `node_modules/`, or personal local paths.
