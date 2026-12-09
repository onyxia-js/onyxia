import { expect, test } from "bun:test";
import { initial, nativeStatus } from "../src/video/session.ts";

test("Media3 loading preserves the host's playback intent", () => {
  const buffering = nativeStatus("loading", 1200, 4000, true);
  expect(buffering).toEqual({
    position: 1200,
    duration: 4000,
    playing: true,
    loading: true,
    ended: false,
  });
  expect(nativeStatus("playing", 1200, 4000)).toMatchObject({
    started: true,
    playing: true,
  });
  expect(nativeStatus("loading", 1200, 4000, false)).toMatchObject({
    playing: false,
    loading: true,
  });
  expect(nativeStatus("ended", 4000, 4000, true)).toMatchObject({
    playing: false,
    loading: false,
    ended: true,
  });
  expect({ ...initial, ...nativeStatus("failed", 0, 0, true) }).toMatchObject({
    playing: false,
    loading: false,
  });
});
