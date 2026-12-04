# Contributing

Thank you for your interest in improving **Antigravity Usage Dashboard**!

## Guidelines

1. **Preserve Core Guarantees**: Any changes to [`PROMPT.md`](./PROMPT.md) must maintain:
   - **Local-only operation** (no external network requests or extra LLM API calls).
   - **Real data only** (no hardcoded or mock metrics when `transcript.jsonl` is absent).
   - **Security & resilience** (XSS-safe rendering via `textContent` / escaping, `try/catch` JSONL parsing, and path-traversal checks).
2. **Test Your Changes**: Before opening a pull request, paste your updated `PROMPT.md` into a fresh Antigravity chat to verify that the generated plugin builds, passes the MCP stdio handshake, and renders without errors.
3. **No Personal Data or Artifacts**: Never commit `.env` files, `transcript.jsonl` logs, `node_modules/`, or personal local paths.

## License

By contributing, you agree that your contributions will be licensed under the [MIT License](./LICENSE).
