// Shell text to simple commands, for offensive-tool-guard.mjs. It only reads text and runs nothing.

function closingParen(text, start) {
  let depth = 1;
  let quote = "";
  for (let i = start; i < text.length; i += 1) {
    const char = text[i];
    if (char === "\\" && quote !== "'") i += 1;
    else if (quote) { if (char === quote) quote = ""; }
    else if (char === "'" || char === '"') quote = char;
    else if (char === "(") depth += 1;
    else if (char === ")" && (depth -= 1) === 0) return i;
  }
  return text.length;
}

// Splits text into simple commands: { words: [{ text, inner }], piped, input }.
// `inner` holds the commands inside $(...), `...` or <(...); `input` holds here-strings and `<` files.
export function parse(text, { depth, braces }) {
  if (depth > 12) throw new Error("command is nested too deeply to check");
  const commands = [];
  let current = { words: [], piped: false, input: [] };
  let word = null;
  let quote = "";
  let redirect = "";
  const open = () => { word ??= { text: "", inner: [] }; return word; };
  const endWord = () => {
    if (word && redirect) { if (/^<(<<)?$/.test(redirect)) current.input.push(word); redirect = ""; }
    else if (word) current.words.push(word);
    word = null;
  };
  const endCommand = (piped = false) => {
    endWord();
    redirect = "";
    const empty = !current.words.length; // a line that ends in "|" continues on the next one
    if (!empty) commands.push(current);
    current = { words: [], piped: piped || (empty && current.piped), input: [] };
  };
  const nested = (from, to) => {
    const inner = parse(text.slice(from, to), { depth: depth + 1, braces });
    open().inner.push(...inner);
    commands.push(...inner);
    return to;
  };

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    const next = text[i + 1];
    if (quote === "'") {
      if (char === "'") quote = ""; else word.text += char;
    } else if (char === "\\") {
      i += 1;
      if (next !== "\n") open().text += next ?? "";
    } else if (quote === "$'") {
      if (char === "'") quote = ""; else word.text += char;
    } else if (char === "`") {
      const end = text.indexOf("`", i + 1);
      i = nested(i + 1, end === -1 ? text.length : end);
    } else if (next === "(" && (char === "$" || (!quote && /[<>]/.test(char)))) {
      i = nested(i + 2, closingParen(text, i + 2));
    } else if (quote) {
      if (char === quote) quote = ""; else word.text += char;
    } else if (char === "$" && next === "'") {
      open(); quote = "$'"; i += 1;
    } else if (char === "'" || char === '"') {
      open(); quote = char;
    } else if (char === "#" && !word) {
      while (i + 1 < text.length && text[i + 1] !== "\n") i += 1;
    } else if (/[<>]/.test(char) || (char === "&" && next === ">")) {
      if (word && /^\d*$/.test(word.text)) word = null; // the 2 in 2>file
      endWord();
      redirect = /^&?[<>]+[&|-]?/.exec(text.slice(i, i + 5))[0];
      i += redirect.length - 1;
    } else if (/[;&|()\n]/.test(char) || (braces && /[{}]/.test(char))) {
      const pipe = char === "|" && next !== "|" && text[i - 1] !== "|";
      endCommand(pipe);
    } else if (/\s/.test(char)) {
      endWord();
    } else {
      open().text += char;
    }
  }
  endCommand();
  return commands;
}

// Takes heredoc bodies out of the text. Returns them with the line that opened each one.
export function splitHeredocs(text) {
  const lines = text.split("\n");
  const positions = new Map();
  for (const [i, line] of text.includes("<<") ? lines.entries() : []) {
    const key = line.trim();
    if (positions.has(key)) positions.get(key).push(i); else positions.set(key, [i]);
  }
  const kept = [];
  const heredocs = [];
  for (let i = 0; i < lines.length; i += 1) {
    kept.push(lines[i]);
    const opener = lines[i];
    for (const [, quote, tag] of opener.matchAll(/(?<!<)<<-?[ \t]*(\\|['"]?)([\w.-]+)/g)) {
      const ends = positions.get(tag) ?? [];
      while (ends[0] <= i) ends.shift();
      if (!ends.length) continue;
      const end = ends[0];
      heredocs.push({ opener, quoted: quote !== "", body: lines.slice(i + 1, end).join("\n") });
      i = end;
    }
  }
  return { text: kept.join("\n"), heredocs };
}
