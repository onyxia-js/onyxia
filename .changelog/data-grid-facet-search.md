---
hype: 40
---

### Search long facet lists

The default facet picker offers choice search for columns with at least 12 choices. Searching keeps existing selections and counts. Custom controls can use `getGridColumnFacets(filter).search(text)`. The picker can select or clear every matching choice while preserving selections outside the search. Custom pickers can call `facets.setSelectedMany(values, checked)`.

Use `getGridFacetSearch(facets, text)` for matching choices and shared bulk actions in a custom picker.
