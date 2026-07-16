import assert from "node:assert/strict";
import test from "node:test";
import { parseDxf } from "../lib/dxf.ts";

test("parses LINE, LWPOLYLINE, and classic closed POLYLINE entities", () => {
  const dxf = `0\nSECTION\n2\nENTITIES\n0\nLINE\n10\n0\n20\n0\n11\n100\n21\n50\n0\nLWPOLYLINE\n70\n0\n10\n0\n20\n0\n10\n20\n20\n0\n10\n20\n20\n20\n0\nPOLYLINE\n70\n1\n0\nVERTEX\n10\n0\n20\n0\n0\nVERTEX\n10\n10\n20\n0\n0\nVERTEX\n10\n10\n20\n10\n0\nSEQEND\n0\nENDSEC\n0\nEOF`;
  const lines = parseDxf(dxf);
  assert.equal(lines.length, 6);
  assert.deepEqual(lines[0], { x: 0, y: -0, x2: 100, y2: -50 });
  assert.deepEqual(lines.at(-1), { x: 10, y: -10, x2: 0, y2: -0 });
});
