### Save and restore a grid layout

The People column layout sandbox uses `One.Storage` with `captureGridColumnLayout` and `resolveGridColumnLayout`. It demonstrates restoring column order, visibility, widths, and pins after a reload, and clearing preferences to return to defaults.

The saved-layout example keeps restored preferences in controlled state. Reset columns restores app defaults for the session, and Forget saved layout also removes the stored snapshot.
