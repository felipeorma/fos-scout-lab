#!/usr/bin/env bash
# Instala las skills de terceros en .claude/skills/ (ignorado por git).
#
# Cada repo se baja FIJADO al commit que se revisó (SHA abajo): si el autor
# cambia algo después, aquí no entra hasta que alguien lo revise y suba el SHA.
# No se copian al repo porque algunas no traen licencia (StackForge, la
# colección de Composio) y Huashu pesa decenas de MB. No se instalan hooks:
# los scripts de install-hook de Hallmark y design-gate-hook de Huashu quedan
# fuera a propósito.
#
# Uso: bash scripts/instalar-skills.sh
set -euo pipefail

DESTINO="$(cd "$(dirname "$0")/.." && pwd)/.claude/skills"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
mkdir -p "$DESTINO"

# repo | SHA revisado | origen dentro del repo | nombre de la skill
SKILLS=(
  "Nutlope/hallmark|04977e15f3dfd6ee4b74c887dac3eb52665d6c92|skills/hallmark|hallmark"
  "alchaincyf/huashu-design|59065698ad63f87ea1532c126c87f488d4f93fd6|.|huashu-design"
  "codexskills/skill-builder|ab275d478c9813e3843709d3714240e5947c9099|.|stackforge"
  "jeffallan/claude-skills|effe2a11c4ad856e93b06c8dd0446fc8b833c5ad|plugin/skills/react-expert|react-expert"
  "jeffallan/claude-skills|effe2a11c4ad856e93b06c8dd0446fc8b833c5ad|plugin/skills/nextjs-developer|nextjs-developer"
  "jeffallan/claude-skills|effe2a11c4ad856e93b06c8dd0446fc8b833c5ad|plugin/skills/typescript-pro|typescript-pro"
  "jeffallan/claude-skills|effe2a11c4ad856e93b06c8dd0446fc8b833c5ad|plugin/skills/test-master|test-master"
  "jeffallan/claude-skills|effe2a11c4ad856e93b06c8dd0446fc8b833c5ad|plugin/skills/code-reviewer|code-reviewer"
  "jeffallan/claude-skills|effe2a11c4ad856e93b06c8dd0446fc8b833c5ad|plugin/skills/playwright-expert|playwright-expert"
  "ComposioHQ/awesome-claude-skills|be2a406907dbc61b73e6827ded415c96139d13a2|theme-factory|theme-factory"
  "ComposioHQ/awesome-claude-skills|be2a406907dbc61b73e6827ded415c96139d13a2|brand-guidelines|brand-guidelines"
  "ComposioHQ/awesome-claude-skills|be2a406907dbc61b73e6827ded415c96139d13a2|canvas-design|canvas-design"
  "ComposioHQ/awesome-claude-skills|be2a406907dbc61b73e6827ded415c96139d13a2|webapp-testing|webapp-testing"
  "ComposioHQ/awesome-claude-skills|be2a406907dbc61b73e6827ded415c96139d13a2|skill-creator|skill-creator"
)

declare -A CLONES
for fila in "${SKILLS[@]}"; do
  IFS='|' read -r repo sha origen nombre <<<"$fila"
  clave="${repo//\//_}_$sha"
  if [ -z "${CLONES[$clave]:-}" ]; then
    echo "→ $repo @ ${sha:0:7}"
    git init -q "$TMP/$clave"
    git -C "$TMP/$clave" fetch -q --depth=1 "https://github.com/$repo" "$sha"
    git -C "$TMP/$clave" checkout -q FETCH_HEAD
    CLONES[$clave]=1
  fi
  rm -rf "$DESTINO/$nombre"
  mkdir -p "$DESTINO/$nombre"
  # Se copia todo menos .git, y sin los scripts que instalan hooks.
  (cd "$TMP/$clave/$origen" && tar --exclude=.git --exclude='install-hook.mjs' --exclude='design-gate-hook.sh' --exclude='lint-hook.mjs' -cf - .) | tar -xf - -C "$DESTINO/$nombre"
  [ -f "$DESTINO/$nombre/SKILL.md" ] && echo "   ✓ $nombre" || echo "   ✗ $nombre sin SKILL.md"
done
echo "Listo: $DESTINO (reinicia Claude Code para cargarlas)."
