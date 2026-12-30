# Security Policy

## Supported Versions

Security fixes are released for the latest minor version on `main`:

| Version | Supported |
| :--- | :--- |
| `1.2.x` | Yes |
| `< 1.2.0` | No — please upgrade via `install.mjs` |

## Security & Privacy Architecture

Antigravity Usage Dashboard is designed to run **strictly locally** with zero external network transmission:

- **No external network calls or LLM API usage**: All analytics are computed locally from `~/.gemini/antigravity/brain/*/transcript.jsonl` and `~/.gemini/antigravity-cli/brain/*/transcript.jsonl`.
- **Loopback-only daemon communication**: Local daemon RPC requests strictly enforce loopback hosts (`127.0.0.1`, `::1`, `localhost`), disable HTTP redirects, reject oversized or hidden discovery files, verify process ownership (`isProcessAlive`), and never resend live `csrfToken` values across fallback hops.
- **Non-interactive CLI safeguards**: `agy` CLI fallback checks `--version` first, sets `BROWSER=false` and `AGY_CLI_DISABLE_AUTO_UPDATE=true`, aborts early on interactive auth prompts, strips CLI `conversation_id` from `agy usage --json` responses, and backs off for 30 minutes on failure. (Local transcript `convId` directory IDs are intentionally displayed in the local dashboard and exports for drill-down lookup.)
- **Privacy Mode & data hygiene**: Enabling Privacy Mode redacts conversation titles server-side across summaries, conversation details, and CSV/JSON exports. Local `.data/` directories and `config.json`/`live-quota-state.json` files are written atomically with restrictive permissions (`0700` / `0600` on POSIX).
- **Path traversal & XSS protections**: Both `scanTranscripts` and `get_conversation_details` validate conversation IDs, enforce a 50 MiB file size limit, and verify `fs.realpathSync` containment within the brain root to block `..` traversal and escaping symlinks. All dynamic strings rendered into HTML are escaped, and CSV exports neutralize spreadsheet formula prefixes (`=`, `+`, `-`, `@`).

## Reporting a Vulnerability

If you discover a security vulnerability, please **do not** open a public GitHub issue with exploit details.

Instead:
1. Use GitHub's private **Security Advisories** ("Report a vulnerability" under the repository's **Security** tab), or
2. Contact the maintainer directly via GitHub profile contact information.

Please include:
- A clear description of the vulnerability and potential impact
- Steps to reproduce or a minimal proof of concept
- Affected version and OS / Node.js version

We will acknowledge reports within **72 hours** and aim to release a fix promptly once confirmed.
