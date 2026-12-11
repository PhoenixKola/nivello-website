# codex-imagegen (vendored, local tooling only)

- Source: https://github.com/Adamdesgns/codex-imagegen, revision f2727dbc, `skills/codex-imagegen/scripts/imagegen.mjs`, MIT (see LICENSE).
- Local changes: `--model ID` (passed to `codex exec -m`, recorded in the log); `--ignore-rules`; extra disabled Codex features for CLI 0.167.0-alpha.3.2: `unified_exec`, `browser_use_external`, `browser_use_full_cdp_access`, `in_app_browser`, `remote_plugin`, `skill_mcp_dependency_install`, `hooks`.
- Runs Codex with `--ignore-user-config --ephemeral -s read-only` and shell, browser, computer-use, apps, plugins, hooks and multi-agent off. Uses the existing ChatGPT sign-in; no API key. Not shipped to the site.

```
node tools/codex-imagegen/imagegen.mjs --codex "<codex.exe>" --model gpt-6.1-sol --prompt-file p.txt [--image ref.png] --out out.png --log SOURCES.md --timeout-sec 540
```
