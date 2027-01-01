#!/usr/bin/env bash
set -euo pipefail

# The npm package launches the standalone CLI from ~/.local/bin.
version=$(bun -p 'require("./package.json").devDependencies.one')
curl -fsSL --retry 3 https://onestack.dev/install.sh -o "$RUNNER_TEMP/install-one.sh"
ONE_VERSION="$version" ONE_NO_MODIFY_PATH=1 sh "$RUNNER_TEMP/install-one.sh"
