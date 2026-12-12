import { expect, test } from 'bun:test'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

test('translates taps and straight drags while rejecting unsupported paths', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'onyxia-axe-adapter-'))
  const fake = join(directory, 'fake-axe')
  const log = join(directory, 'calls.jsonl')

  try {
    await Bun.write(
      fake,
      '#!/usr/bin/env bun\nawait Bun.write(process.env.ONYXIA_AXE_TEST_LOG, JSON.stringify(process.argv.slice(2)) + "\\n", { createPath: true })\n',
    )

    await Bun.$`chmod +x ${fake}`.quiet()

    const child = Bun.spawn(
      [
        process.execPath,
        resolve('sandbox/scripts/axe-tap/axe'),
        'one-test-input',
        '--udid',
        'fixture',
      ],
      {
        stdin: 'pipe',
        stdout: 'pipe',
        stderr: 'pipe',
        env: {
          ...process.env,
          ONYXIA_AXE_BINARY: fake,
          ONYXIA_AXE_TEST_LOG: log,
        },
      },
    )

    const tap = [
      { pointerId: 1, phase: 'down', atMs: 0, x: 10, y: 20 },
      { pointerId: 1, phase: 'up', atMs: 50, x: 10, y: 20 },
    ]

    const straight = [
      { pointerId: 1, phase: 'down', atMs: 0, x: 10, y: 20 },
      { pointerId: 1, phase: 'move', atMs: 150, x: 60, y: 20 },
      { pointerId: 1, phase: 'up', atMs: 300, x: 110, y: 20 },
    ]

    const curved = [straight[0], { ...straight[1], y: 40 }, straight[2]]
    const multiPointer = [
      straight[0],
      { ...straight[1], pointerId: 2 },
      straight[2],
    ]

    child.stdin.write(
      [tap, straight, curved, multiPointer]
        .map((samples) => JSON.stringify(samples))
        .join('\n') + '\n',
    )

    await child.stdin.end()

    const output = (await new Response(child.stdout).text())
      .trim()
      .split('\n')
      .map((line) => JSON.parse(line))

    expect(await child.exited).toBe(0)
    expect(output.slice(0, 3)).toEqual([
      { ready: true },
      { ok: true },
      { ok: true },
    ])

    expect(output[3].error).toContain('straight, uniformly timed drags')
    expect(output[4].error).toContain('one completed touch')
    expect(JSON.parse((await Bun.file(log).text()).trim())[0]).toBe('swipe')
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
})
