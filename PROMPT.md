Install (or upgrade) the **Antigravity Usage Dashboard** MCP App plugin directly from GitHub (`https://github.com/zhen4373/antigravity-usage-dashboard`) instead of generating the source code from scratch.

**Steps**:
1. **Confirm Setup**:
   - Check if `[PLUGIN_DIR]` (default: `~/.gemini/config/plugins/usage-dashboard` on macOS/Linux, or `%USERPROFILE%\.gemini\config\plugins\usage-dashboard` on Windows) already exists. If it does, inform me you will upgrade it in place while preserving `.data/` (my settings and cache), and ask for confirmation before running the installer.
   - Ask which UI language I prefer (`en`, `zh-TW`, or `zh-CN`; default: `[DEFAULT_LANGUAGE]` = `en`).
2. **Download from GitHub**:
   - Fetch the latest repository into a temporary folder using `git clone --depth 1 https://github.com/zhen4373/antigravity-usage-dashboard.git <tmpDir>` (if `git` is unavailable, download and extract `https://github.com/zhen4373/antigravity-usage-dashboard/archive/refs/heads/main.tar.gz`).
3. **Run the Cross-Platform Installer**:
   - Execute `node <tmpDir>/install.mjs --lang=<chosen_lang>` (append `--dir=<PLUGIN_DIR>` if customized, `--strategy=[LIVE_QUOTA_STRATEGY]` if customized, or `--rebuild` if I ask to compile `app.html` locally).
   - Do not hand-edit `~/.gemini/config/config.json`. Let `install.mjs` install runtime dependencies, generate the cross-platform `mcp_config.json` with resolved absolute paths, and run its built-in MCP stdio handshake verification (`initialize`, `tools/list`, `resources/list`).
4. **Clean Up & Hand Off**:
   - Delete `<tmpDir>` after `install.mjs` exits with code `0`.
   - Give me the direct plugin link `[Usage Dashboard](customization://usage-dashboard)` (matching the installed directory name) and remind me to enable or restart `usage-dashboard_dashboard` under **Customizations / MCP Servers**, then open **Usage Dashboard** from the left sidebar under **Plugins**.
