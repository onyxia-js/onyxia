### Run actions and edit tweaks from macOS DevTools

Run `bun run devtools:sandbox` to open a paired browser session. The macOS DevTools window shows the running app's actions and mounted tweaks. Apps can opt in to the same connection with `connectDevtoolsBridge({ endpoint, grant, label, tweaks, openSocket })` from `onyxia/devtools/bridge`.
