#!/usr/bin/env bash
# Synchronise uniquement docs/screenshots après succès de la CI sur main.
set -euo pipefail
artifact="$1"
expected="$2"

info() {
  echo "Information : $1"
  if [ -n "${GITHUB_STEP_SUMMARY:-}" ]; then
    echo "Information : $1" >> "$GITHUB_STEP_SUMMARY"
  fi
}

[ "$(git rev-parse HEAD)" = "$expected" ] || { info "Le commit extrait ne correspond pas à la CI réussie."; exit 1; }
[ -f "$artifact/index.json" ] && [ -f "$artifact/README.md" ] || { info "Artefact de galerie absent."; exit 1; }

if [ -n "$(find "$artifact" ! -type f ! -type d -print -quit)" ]; then
  info "Artefact refusé : lien ou fichier spécial."; exit 1
fi
while IFS= read -r -d '' file; do
  case "$file" in
    ./index.json|./README.md) ;;
    ./*/*.png)
      if [[ ! "$file" =~ ^[.]/[a-z0-9]+(-[a-z0-9]+)*/[a-z0-9]+(-[a-z0-9]+)*[.]png$ ]]; then
        info "Chemin d'image refusé."; exit 1
      fi
      ;;
    *) info "Fichier inattendu dans l'artefact : $file"; exit 1 ;;
  esac
done < <(cd "$artifact" && find . -mindepth 1 ! -type d -print0)

git fetch origin main
if [ "$(git rev-parse origin/main)" != "$expected" ]; then
  info "main a avancé depuis la CI réussie. La prochaine CI synchronisera la galerie."
  exit 0
fi

repo="${GITHUB_REPOSITORY:-}"
if [ -n "$repo" ] && command -v gh >/dev/null 2>&1; then
  protected="$(gh api "repos/$repo/branches/main" --jq '.protected' 2>/dev/null || echo unknown)"
  rules="$(gh api "repos/$repo/rules/branches/main" --jq 'length' 2>/dev/null || echo unknown)"
  info "Protection de main : $protected ; règles actives : $rules. Aucun contournement ne sera tenté."
fi

rm -rf docs/screenshots
mkdir -p docs/screenshots
cp -a "$artifact/." docs/screenshots/
git add -A -- docs/screenshots
if git diff --cached --quiet; then
  info "Galerie déjà synchronisée."
  exit 0
fi
unexpected="$(git diff --cached --name-only | grep -v '^docs/screenshots/' || true)"
[ -z "$unexpected" ] || { info "Modification hors de docs/screenshots refusée."; exit 1; }

git -c user.name='github-actions[bot]' -c user.email='41898282+github-actions[bot]@users.noreply.github.com'   commit -m "docs(screenshots): synchroniser la galerie de captures par module [skip ci]"   -m "Images générées après la CI réussie du commit $expected."

if git push origin HEAD:refs/heads/main; then
  info "Galerie synchronisée dans docs/screenshots."
else
  info "Synchronisation refusée (protection de branche ou avance concurrente de main). Aucun forçage."
fi
