### Filter numeric columns by range

Set `filterFn: "inNumberRange"` and enable column filters to show minimum and maximum inputs. Users can leave either bound open and apply the range with Enter or the Apply button. Escape discards the draft, and invalid ranges leave the applied filter in place.

The remote grid sends numeric range bounds to its server. Paging, team facet counts, and all-matching selection use the same bounds.
