import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

// Pin the verified source + output pairs. Subsetting changes the table layout.
// Run scripts/verify-fonts.py to check character coverage and reproduce the assets.
const pairs = [
  ["dmsans", "49958d3e41bee15f73982e83470e06e0c0d35537adb17c10cc41d3775807f260"],
  ["fraunces", "f67d2c49e537932727d6a4f44bd8e1e2d6f5605fa7084228c4ac3167654095f5"],
  ["notosansbengali", "1fe86739179e5dedcd1c55450035100b820f5e8aa3202263b7f2355e2804a2ab"],
  ["notosansdevanagari", "7d22389ca1ed9d9a5c264929db2aca509088c029017ced4c8d7576acfeaa1795"],
  ["notosanskannada", "625b8451dba0957c40abd15d440053ace09c9f9ab2e73c905ae4e2bc68e8edc4"],
] as const;

for (const [name, digest] of pairs) {
  it(name + " matches its verified source and web font", () => {
    const source = readFileSync("app/fonts/" + name + ".ttf");
    const font = readFileSync("app/fonts/" + name + ".woff2");
    expect(font.toString("ascii", 0, 4)).toBe("wOF2");
    expect(font.readUInt32BE(8)).toBe(font.length);
    expect(font.length).toBeLessThan(source.length);
    expect(createHash("sha256").update(source).update(font).digest("hex")).toBe(digest);
  });
}
