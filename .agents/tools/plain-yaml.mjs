// Reads the subset of YAML that `.agents/plugins.yaml` uses: nested mappings, lists of
// strings, and plain or quoted scalars on one line. plugin-config.mjs falls back to it when
// the `yaml` package is not installed. Anything outside the subset throws instead of
// guessing; install.test.mjs compares the result against `yaml`.

const PAIR = /^([A-Za-z0-9_-]+):(?:\s+(.*))?$/;

function scalar(text, line) {
  if (text.startsWith('"')) {
    try {
      return JSON.parse(text);
    } catch {
      throw new Error(`line ${line}: unsupported quoted text`);
    }
  }
  if (/^'(?:[^']|'')*'$/.test(text)) return text.slice(1, -1).replaceAll("''", "'");
  // Flow collections, anchors, block scalars, comments after a value, and non-string plain values are left to `yaml`.
  if (/^[[\]{}&*!|>'%@`,?#]|\s#|:\s|^(?:true|false|null|~|[-+.]?\d[\d_.eE+-]*)$/i.test(text)) {
    throw new Error(`line ${line}: unsupported value '${text}'`);
  }
  return text;
}

export function parsePlainYaml(source) {
  const lines = source
    .split(/\r?\n/)
    .map((raw, index) => ({ line: index + 1, indent: raw.length - raw.trimStart().length, text: raw.trim(), raw }))
    .filter(({ text }) => text && !text.startsWith("#"));
  if (lines.some(({ raw }) => /^\s*\t/.test(raw))) throw new Error("tabs are not allowed in indentation");
  let next = 0;

  function block(indent) {
    const list = lines[next].text.startsWith("- ");
    const value = list ? [] : {};
    while (next < lines.length && lines[next].indent === indent) {
      const { text, line } = lines[next];
      next += 1;
      if (list) {
        if (!text.startsWith("- ")) throw new Error(`line ${line}: expected a list entry`);
        value.push(scalar(text.slice(2).trim(), line));
        continue;
      }
      const pair = PAIR.exec(text);
      if (!pair) throw new Error(`line ${line}: expected 'key: value'`);
      const [, key, rest] = pair;
      if (Object.hasOwn(value, key)) throw new Error(`line ${line}: '${key}' is repeated`);
      if (rest) value[key] = scalar(rest, line);
      else value[key] = lines[next]?.indent > indent ? block(lines[next].indent) : null;
    }
    if (next < lines.length && lines[next].indent > indent) throw new Error(`line ${lines[next].line}: unexpected indentation`);
    return value;
  }

  if (!lines.length) return null;
  const document = block(lines[0].indent);
  if (next < lines.length) throw new Error(`line ${lines[next].line}: unexpected indentation`);
  return document;
}
