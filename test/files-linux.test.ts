import { expect, test } from 'bun:test'

test('Linux file operations', async () => {
  const process = Bun.spawn(['bun', 'test', 'scripts/test-fixtures/files-linux.test.ts'], {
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
