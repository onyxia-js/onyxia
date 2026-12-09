import { expect, test } from "bun:test";
import { fitSurface } from "../src/video/apple-layout.ts";

const frame = { width: 300, height: 200 };
const clip = { width: 160, height: 80 };

test("Apple video centers the contained or cropped frame without stretching", () => {
  expect(fitSurface(frame, clip, "contain")).toEqual({
    position: "absolute",
    left: 0,
    top: 25,
    width: 300,
    height: 150,
    transform: undefined,
  });
  expect(fitSurface(frame, clip, "cover")).toEqual({
    position: "absolute",
    left: -50,
    top: 0,
    width: 400,
    height: 200,
    transform: undefined,
  });
});

test("Apple video fills the viewport using a centered nonuniform transform", () => {
  expect(fitSurface(frame, clip, "fill")).toMatchObject({
    top: 25,
    width: 300,
    height: 150,
    transform: `scale(1, ${4 / 3})`,
  });
});
