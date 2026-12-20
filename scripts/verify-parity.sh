#!/usr/bin/env bash
# Rebuild and compare HTML against the baseline, ignoring asset hashes
# and Astro scope attributes. Exit 0 = no structural/content change.
set -uo pipefail
cd "$(dirname "$0")/.."

if [ ! -d .baseline ]; then
  echo "ERROR: no .baseline/ — run scripts/snapshot-baseline.sh first" >&2
  exit 2
fi

npm run build >/dev/null || { echo "BUILD FAILED" >&2; exit 2; }

norm() {
  sed -E \
    -e 's#/_astro/[A-Za-z0-9_.-]+\.(css|js)#/_astro/ASSET#g' \
    -e 's# ?data-astro-cid-[a-z0-9]+(="[^"]*")?##g' \
    -e 's# ?astro-[a-z0-9]{8}##g' \
    "$1"
}

fail=0

# Route set must match exactly.
if ! diff <(cd dist/client && find . -name '*.html' | sort) \
          <(cd .baseline && find . -name '*.html' | sort) > /tmp/routes.diff; then
  echo "ROUTE SET CHANGED:"; cat /tmp/routes.diff; fail=1
fi

while IFS= read -r f; do
  rel="${f#dist/client/}"
  [ -f ".baseline/$rel" ] || continue
  if ! diff -q <(norm "$f") <(norm ".baseline/$rel") >/dev/null; then
    echo "CHANGED: $rel"
    diff -u <(norm ".baseline/$rel") <(norm "$f") | head -30
    fail=1
  fi
done < <(find dist/client -name '*.html' | sort)

# Every page carries exactly one appearance control: the notebook's paper
# switch (PaperSwitch.astro) or, on /studio, the studio switch
# (StudioSwitch.astro). Never two of any kind, and never one of each:
# each is a native radio group and two mounted controls would fight over
# which is checked.
while IFS= read -r f; do
  theme=$(grep -o 'class="theme-toggle"' "$f" | wc -l | tr -d ' ')
  studio=$(grep -o 'class="studio-switch"' "$f" | wc -l | tr -d ' ')
  if [ $((theme + studio)) -ne 1 ]; then
    echo "APPEARANCE CONTROL COUNT WRONG: $f has theme=$theme studio=$studio, expected exactly one of either"
    fail=1
  fi
done < <(find dist/client -name '*.html' | sort)

# The old app URL's redirects must survive into the built output. They live in
# public/_redirects as raw rules; a build that drops them still succeeds and
# still passes every test, and the only symptom is the old link 404ing in
# production. So the gate that already builds checks for them.
for rule in '/apps/aftershot/' '/apps/aftershot' '/catsbypost/privacy/' '/catsbypost/privacy'; do
  if ! grep -qE "^${rule}[[:space:]]" dist/client/_redirects 2>/dev/null; then
    echo "REDIRECT MISSING from dist/client/_redirects: $rule"
    fail=1
  fi
done

[ $fail -eq 0 ] && echo "PARITY OK — all pages match baseline"
exit $fail
