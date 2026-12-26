#!/usr/bin/env bash
# Checks a commit chosen for a hand-started deploy (see ROLLBACK.md), and
# prints its full id. Refuses:
#   - anything that isn't a commit id;
#   - a commit that isn't in the branch's history (dev deploys from develop,
#     prod from main), so only code that went through that branch ships;
#   - a commit older than the rollback floor: code from before Argon2id
#     password hashes can't check them, and every customer or admin whose
#     password was set or upgraded since would be locked out.
#
#   scripts/check-deploy-commit.sh <commit> <branch>
set -euo pipefail

# The first commit that reads Argon2id hashes. Never deploy anything older.
ROLLBACK_FLOOR="${ROLLBACK_FLOOR:-4161ebc}"

commit="${1:-}"
branch="${2:-}"
fail() {
  echo "Refusing to deploy: $*" >&2
  exit 1
}

[[ -n "$branch" ]] || fail "no branch given."
[[ "$commit" =~ ^[0-9a-fA-F]{7,40}$ ]] || fail "\"$commit\" is not a commit id (7 to 40 hex characters)."

sha=$(git rev-parse --verify --quiet "${commit}^{commit}") || fail "commit $commit is not in this repository."
floor=$(git rev-parse --verify --quiet "${ROLLBACK_FLOOR}^{commit}") ||
  fail "the rollback floor $ROLLBACK_FLOOR is not in this repository yet, so no commit can be checked against it."

git merge-base --is-ancestor "$sha" "origin/$branch" 2>/dev/null ||
  git merge-base --is-ancestor "$sha" "$branch" 2>/dev/null ||
  fail "commit ${sha:0:7} is not in the history of $branch."

git merge-base --is-ancestor "$floor" "$sha" ||
  fail "commit ${sha:0:7} is older than ${ROLLBACK_FLOOR} (Argon2id password hashes). Code before it can't sign in anyone whose password was set or upgraded since. See ROLLBACK.md."

echo "$sha"
