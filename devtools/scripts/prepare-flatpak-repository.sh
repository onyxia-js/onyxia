#!/usr/bin/env bash
set -euo pipefail

if [ "$#" -lt 6 ] || [ "$#" -gt 7 ]; then
  echo 'Usage: prepare-flatpak-repository.sh BUNDLE OUTPUT_DIR APP_ID BRANCH UPDATE_URL KEY_FINGERPRINT [--test-loopback]' >&2
  exit 2
fi
bundle=$1
output=$2
app_id=$3
branch=$4
update_url=$5
key=$6
mode=${7:-}

script_dir="$(cd "$(dirname "$0")" && pwd)"
python3 "$script_dir/validate-flatpak-release.py" "$app_id" "$branch" "$update_url" "$key" "$mode"

if [ ! -f "$bundle" ] || [ -L "$bundle" ]; then
  echo 'Bundle must be a regular file' >&2
  exit 2
fi
if [ -e "$output" ] || [ -L "$output" ]; then
  echo 'Output directory must not already exist' >&2
  exit 2
fi
: "${GNUPGHOME:?GNUPGHOME must point to the signing keyring}"
mkdir -m 700 "$output"
printf '%s\n' "$update_url" > "$output/update-url.txt"
repo="$output/repo"
ostree --repo="$repo" init --mode=archive
flatpak build-import-bundle "$repo" "$bundle"
ref="app/$app_id/x86_64/$branch"
refs="$(ostree --repo="$repo" refs)"
if [ "$refs" != "$ref" ]; then
  echo 'Bundle reference does not match the requested app, architecture, and branch' >&2
  exit 1
fi
gpg --batch --export "$key" > "$output/public.gpg"
test -s "$output/public.gpg"
flatpak build-sign --gpg-sign="$key" --gpg-homedir="$GNUPGHOME" "$repo" "$app_id" "$branch"
flatpak build-update-repo --gpg-sign="$key" --gpg-homedir="$GNUPGHOME" "$repo"
flatpak build-bundle --repo-url="$update_url" --gpg-keys="$output/public.gpg" \
  "$repo" "$output/app.flatpak" "$app_id" "$branch"
