#!/usr/bin/env bash
# Exécute une étape CI informative : aucune annotation d'erreur ou d'avertissement.
set -u
script="$1"
state="${RUNNER_TEMP:-/tmp}/screenshots-ci-stopped"

summary() {
  if [ -n "${GITHUB_STEP_SUMMARY:-}" ]; then
    printf '%s\n' "$1" >> "$GITHUB_STEP_SUMMARY"
  fi
}

if [ -f "$state" ]; then
  echo "Information : étape non exécutée, une préparation précédente n'a pas abouti."
  exit 0
fi

token="$(cat /proc/sys/kernel/random/uuid)"
printf '::stop-commands::%s\n' "$token"
bash --noprofile --norc -eo pipefail "$script"
code=$?
printf '::%s::\n' "$token"

if [ "$code" -ne 0 ]; then
  touch "$state"
  echo "Information : la galerie n'a pas pu être générée ou synchronisée (code $code)."
  summary ""
  summary "Information : la galerie n'a pas pu être générée ou synchronisée (code $code). Aucun effet sur la CI."
fi
exit 0
