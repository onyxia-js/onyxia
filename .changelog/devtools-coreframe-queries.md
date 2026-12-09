---
hype: 70
---

### Coreframe Dev and database Queries tabs

Check Coreframe's managed development status or run a read-only database query probe from a connected app. Use the [Coreframe Dev](src/devtools/coreframe/README.md) and [Queries](src/devtools/queries/README.md) guides to register the actions in your app. The Queries module includes a [server-side Drizzle adapter](src/devtools/queries/drizzle/README.md).

```ts
import { devtoolsPlugin } from 'onyxia/devtools'

export default {
  bun: {
    plugins: [
      devtoolsPlugin({
        modules: ['onyxia/devtools/coreframe', 'onyxia/devtools/queries'],
      }),
    ],
  },
}
```
