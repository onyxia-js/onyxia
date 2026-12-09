### Keep streamed CSV consistent during column changes

A CSV stream fails if the grid's column definitions are replaced while the export is in progress. The file saver discards the incomplete write.
