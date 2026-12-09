# Onyxia source

When you introduce an implementation choice that would surprise a reader, record each decision essential to understanding it in a short comment. Put the comment beside the code it explains whenever possible, or at the closest shared point if the decision affects several places. Name the constraint or tradeoff that drove the choice. A sentence is usually enough.

```ts
// Register before subscribing because the first callback can fire synchronously.
register(listener);
subscribe(listener);
```
