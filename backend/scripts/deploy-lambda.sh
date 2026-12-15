#!/usr/bin/env bash
# Builds and deploys one Lambda stage. Usage (from backend/):
#   scripts/deploy-lambda.sh dev
#   scripts/deploy-lambda.sh prod --confirm-prod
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

export SAM_CLI_TELEMETRY=0
sam validate --lint
sam build
sam deploy --config-env "$stage" --parameter-overrides "file://$params" "Stage=$stage"
