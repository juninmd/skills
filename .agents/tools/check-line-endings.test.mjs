import assert from "node:assert/strict";
import test from "node:test";
import { findLineEndingErrors, lineEndingError } from "./check-line-endings.mjs";

test("a CRLF text file fails and names the LF fix", () => {
  const error = lineEndingError("cspell.json", Buffer.from('{\r\n  "words": []\r\n}\r\n'));
  assert.match(error, /cspell\.json: contains CRLF/);
  assert.match(error, /Convert the file to LF/);
  assert.match(error, /\.gitattributes sets eol=lf/);
});

test("LF text and binary files pass", () => {
  assert.equal(lineEndingError("README.md", Buffer.from("# Title\n")), null);
  assert.equal(lineEndingError("docs/shot.png", Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a])), null);
  assert.equal(lineEndingError("blob.dat", Buffer.from([0x00, 0x0d, 0x0a])), null);
  assert.deepEqual(
    findLineEndingErrors([{ file: "a.md", buffer: Buffer.from("ok\n") }]),
    [],
  );
});
