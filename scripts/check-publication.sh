#!/usr/bin/env bash
set -euo pipefail

package="$(node -p 'require("./package.json").name')"
version="$(node -p 'require("./package.json").version')"
npm view "$package" versions --json > "$RUNNER_TEMP/npm-versions.json"
publication="$(VERSION="$version" node -e '
  const value = require(process.argv[1]);
  const versions = Array.isArray(value) ? value : [value];
  if (!versions.length || versions.some((item) => typeof item !== "string")) process.exit(1);
  const version = process.env.VERSION;
  console.log("already_published=" + versions.includes(version));
' "$RUNNER_TEMP/npm-versions.json")"
if grep -qx "already_published=true" <<< "$publication"; then
  npm view "$package@$version" gitHead --json > "$RUNNER_TEMP/npm-git-head.json"
  published_head="$(node -e 'const value = require(process.argv[1]); if (typeof value !== "string" || !/^[a-f0-9]{40}$/.test(value)) process.exit(1); process.stdout.write(value)' "$RUNNER_TEMP/npm-git-head.json")"
  if [ "$published_head" != "$(git rev-parse HEAD)" ]; then
    echo 'The published npm version records a different source commit.' >&2
    exit 1
  fi
  echo "$package@$version is already published from the release commit." >&2
fi
echo "$publication"
