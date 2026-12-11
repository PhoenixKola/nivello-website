#!/usr/bin/env bash
# usage: CODEX_BIN=/path/to/codex gen.sh <name> [reference.png]   (prompt: prompts/<name>.txt, output: raw/<name>.png)
cd "$(dirname "$0")/../.."
name="$1"; ref="$2"
: "${CODEX_BIN:?set CODEX_BIN to the codex executable path}"
args=(--codex "$CODEX_BIN" --model gpt-6.1-sol --prompt-file "docs/homepage-evidence/prompts/$name.txt" --out "docs/homepage-evidence/raw/$name.png" --log "docs/homepage-evidence/raw/generation-log.md" --timeout-sec 540)
[ -n "$ref" ] && args+=(--image "$ref")
node tools/codex-imagegen/imagegen.mjs "${args[@]}" 2>&1 | tail -1
