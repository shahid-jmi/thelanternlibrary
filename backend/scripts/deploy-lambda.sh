#!/usr/bin/env bash
# Builds and deploys one Lambda stage. Usage (from backend/):
#   scripts/deploy-lambda.sh dev
#   scripts/deploy-lambda.sh prod --confirm-prod
#
# GitHub Actions runs the same script (.github/workflows/backend-deploy.yml).
#
# Parameters, secrets included, come from .lambda-params.<stage>.yaml, passed
# to SAM as file:// so they never appear on the command line or in output.
# SAM shows a change set and asks before applying it (confirm_changeset).
set -euo pipefail

stage="${1:-}"
case "$stage" in
  dev) ;;
  prod)
    if [[ "${2:-}" != "--confirm-prod" ]]; then
      echo "Refusing to deploy prod without --confirm-prod." >&2
      exit 1
    fi
    ;;
  *)
    echo "Usage: scripts/deploy-lambda.sh dev | prod --confirm-prod" >&2
    exit 1
    ;;
esac

cd "$(dirname "$0")/.."
params="$PWD/.lambda-params.$stage.yaml"

if [[ ! -f "$params" ]]; then
  echo "Missing $params (copy .lambda-params.example.yaml and fill it in)." >&2
  exit 1
fi
if ! git check-ignore -q "$params"; then
  echo "$params is not gitignored; refusing to use a secrets file git could commit." >&2
  exit 1
fi
chmod 600 "$params"

# SAM's YAML errors quote the offending values, secrets included, so catch the
# common mistake (a key written twice) here and report only its name.
dupes="$(grep -oE '^[A-Za-z0-9]+:' "$params" | sort | uniq -d | tr -d ':' | tr '\n' ' ')"
if [[ -n "$dupes" ]]; then
  echo "$params lists these settings more than once: $dupes. Keep one line for each." >&2
  exit 1
fi

export SAM_CLI_TELEMETRY=0
sam validate --lint
sam build
# In GitHub Actions (CI=true) nobody can answer the change-set prompt; the
# workflow's test job and branch rules are the gate there instead.
confirm=()
if [[ "${CI:-}" == "true" ]]; then
  confirm=(--no-confirm-changeset)
fi
sam deploy --config-env "$stage" ${confirm[@]+"${confirm[@]}"} --parameter-overrides "file://$params" "Stage=$stage"
