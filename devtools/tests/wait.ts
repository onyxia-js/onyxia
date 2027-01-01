type Locator = { count(): Promise<number> }

// Desktop discovery, socket updates and the secondary window run outside the UI clock.
export async function waitFor(locator: Locator, description: string) {
  for (let attempt = 0; attempt < 100; attempt++) {
    if ((await locator.count()) > 0) {
      return
    }

    await Bun.sleep(50)
  }

  throw new Error(`Timed out waiting for ${description}`)
}
