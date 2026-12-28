import { expect, test } from 'bun:test'

for (const fixture of ['files-linux', 'files-native-save']) {
  test(fixture, async () => {
    const process = Bun.spawn(['bun', 'test', `scripts/test-fixtures/${fixture}.test.ts`], {
      stdout: 'pipe',
      stderr: 'pipe',
    })

    const [stdout, stderr, exitCode] = await Promise.all([
      new Response(process.stdout).text(),
      new Response(process.stderr).text(),
      process.exited,
    ])

    expect({ exitCode, stdout, stderr }).toMatchObject({ exitCode: 0 })
  })
}
