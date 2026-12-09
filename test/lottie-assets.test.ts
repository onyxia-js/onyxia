import { expect, test } from "bun:test";
import { embedAppleImages } from "../src/lottie/apple-assets.ts";

test("embeds each remote bitmap once and leaves precompositions and inline images intact", async () => {
  let requests = 0;
  using server = Bun.serve({
    port: 0,
    fetch() {
      requests++;
      return new Response(new Uint8Array([1, 2, 3]));
    },
  });
  const remote = new URL("image.png", server.url).href;
  const inline = "data:image/png;base64,AA==";
  const assets = [
    { p: remote, u: "" },
    { p: remote, u: "" },
    { p: inline },
    { id: "composition", layers: [] },
  ];
  await embedAppleImages({ assets }, new AbortController().signal);
  expect(requests).toBe(1);
  expect(assets).toEqual([
    { p: "data:application/octet-stream;base64,AQID", e: 1, u: "" },
    { p: "data:application/octet-stream;base64,AQID", e: 1, u: "" },
    { p: inline },
    { id: "composition", layers: [] },
  ]);
});

test("a failed remote bitmap rejects the Apple composition load", async () => {
  using server = Bun.serve({
    port: 0,
    fetch: () => new Response(null, { status: 404 }),
  });
  const composition = { assets: [{ p: server.url.href }] };
  await expect(
    embedAppleImages(composition, new AbortController().signal),
  ).rejects.toThrow("Lottie image request failed (HTTP 404).");
});
