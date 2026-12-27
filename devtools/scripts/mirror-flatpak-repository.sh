#!/usr/bin/env bash
set -euo pipefail

if [ "$#" -lt 6 ] || [ "$#" -gt 7 ]; then
  echo 'Usage: mirror-flatpak-repository.sh UPDATE_URL PUBLIC_KEY APP_ID BRANCH KEY_FINGERPRINT OUTPUT_DIR [--test-loopback]' >&2
  exit 2
fi
url=$1
public_key=$2
app_id=$3
branch=$4
key=$5
output=$6
mode=${7:-}
script_dir="$(cd "$(dirname "$0")" && pwd)"
python3 "$script_dir/validate-flatpak-release.py" "$app_id" "$branch" "$url" "$key" "$mode"

if [ ! -f "$public_key" ] || [ -L "$public_key" ]; then echo 'Public key must be a regular file' >&2; exit 2; fi
if [ -e "$output" ] || [ -L "$output" ]; then echo 'Output directory must not already exist' >&2; exit 2; fi
work="$(mktemp -d)"
trap 'rm -rf -- "$work"' EXIT
export GNUPGHOME="$work/gpg"
mkdir -m 700 "$GNUPGHOME"
gpg --batch --import "$public_key" >/dev/null 2>&1
keys="$(gpg --batch --with-colons --list-keys)"
test "$(awk -F: '$1 == "pub" { n++ } END { print n+0 }' <<< "$keys")" = 1
awk -F: '$1 == "fpr" { print $10 }' <<< "$keys" | grep -Fx -- "${key^^}" >/dev/null
test -z "$(gpg --batch --with-colons --list-secret-keys | awk -F: '$1 == "sec" { print $1 }')"
mkdir -m 700 "$output"
cp "$public_key" "$output/public.gpg"
printf '%s\n' "$url" > "$output/update-url.txt"
repo="$output/repo"
ref="app/$app_id/x86_64/$branch"
ostree --repo="$repo" init --mode=archive
ostree --repo="$repo" remote add --set=gpg-verify=true --set=gpg-verify-summary=true --gpg-import="$public_key" origin "$url"
ostree --repo="$repo" pull --mirror --depth=-1 --disable-static-deltas origin "$ref"
ostree --repo="$repo" rev-parse "$ref" >/dev/null
