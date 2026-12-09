### Pin a DevTools window above other windows

Pass `onKeepOnTopChange` to the DevTools preview to show a Keep on Top button. For example, a One desktop app can use `<Devtools onKeepOnTopChange={(pinned) => setLevel(pinned ? "floating" : "normal")} />` with `setLevel` from `useWindow()`.
