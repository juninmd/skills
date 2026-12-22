// Draw the images of a QA ledger: screens or terminal sessions, labeled for a reader who does not code.
import fs from "node:fs";
import path from "node:path";
import { openBrowser } from "./qa-browser.mjs";

const TEXT = {
  pt: { start: "Início", critical: "crítico", high: "alto", medium: "médio", low: "baixo", bug: "defeito", suggestion: "sugestão", question: "pergunta", before: "Antes", after: "Depois", feature: "Funcionalidade", source: "Onde é prometida", verdict: "Resultado", pass: "funciona", fail: "com defeito", blocked: "não testada", tested: "O que foi testado", fixed: "O que foi corrigido", open: "O que continua aberto", none: "Nada.", steps: "Como ver", test: "Teste", noTest: "Sem teste automático", today: "Como está hoje", how: "Como cada funcionalidade foi testada", normal: "uso normal", invalid: "entrada inválida", twice: "duas vezes", reload: "depois de recarregar", combined: "combinada", fails: "quando o servidor falha", services: "Quando um serviço de fora falha", simulated: "Conferido com um serviço simulado nesta máquina; o serviço real não foi usado.", modes: { slow: "demora", hang: "nunca responde", reset: "a conexão cai antes", lost: "faz o trabalho e a resposta se perde", 500: "erro interno", 429: "pede para esperar", html: "responde uma página", empty: "responde vazio" }, rules: "Regras da especificação", rule: "Regra", seen: "O que o app mostrou", meets: "atende", breaks: "não atende", final: "Conferência final", nTested: "funcionalidades testadas", nFixed: "correções", nTests: "com teste automático", nOpen: "defeitos em aberto", nIdeas: "sugestões" },
  en: { start: "Start", critical: "critical", high: "high", medium: "medium", low: "low", bug: "bug", suggestion: "suggestion", question: "question", before: "Before", after: "After", feature: "Feature", source: "Promised in", verdict: "Result", pass: "works", fail: "broken", blocked: "not tested", tested: "What was tested", fixed: "What was fixed", open: "What is still open", none: "Nothing.", steps: "How to see it", test: "Test", noTest: "No automated test", today: "Today", how: "How each feature was tested", normal: "normal use", invalid: "invalid input", twice: "twice", reload: "after reload", combined: "combined", fails: "when the server fails", services: "When an outside service fails", simulated: "Checked against a stand-in on this machine; the real service was not used.", modes: { slow: "slow", hang: "never answers", reset: "drops the connection first", lost: "does the work and the answer is lost", 500: "internal error", 429: "asks to wait", html: "answers a page", empty: "answers nothing" }, rules: "Rules of the specification", rule: "Rule", seen: "What the app showed", meets: "meets", breaks: "does not meet", final: "Final check", nTested: "features tested", nFixed: "fixes", nTests: "with an automated test", nOpen: "bugs still open", nIdeas: "suggestions" },
};
export const labels = (lang) => TEXT[String(lang ?? "en").slice(0, 2).toLowerCase()] ?? TEXT.en;
export const isText = (file) => file.endsWith(".txt");
// Fixed findings show before and after; open bugs show how the app is today.
export const isDrawn = (b) => b.status === "fixed" || (b.type === "bug" && b.status === "open");
export const escapeHtml = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const COLORS = ["#7d8794", "#ff7b72", "#56d364", "#e3b341", "#79c0ff", "#d2a8ff", "#56d4dd", "#e6edf3"];
const COLOR_CODE = /\u001b\[([\d;]*)m/;

// What stays on screen: no cursor codes or window titles, and a redrawn line keeps only its last version.
export function terminalText(raw) {
  return raw.replace(/\r+\n/g, "\n")
    .replace(/\u001b\][^\u0007\u001b]*(?:\u0007|\u001b\\)/g, "")
    .replace(/\u001b\[[0-9;?]*[A-Za-ln-z]/g, "")
    .split("\n").map((line) => line.replace(/\r+$/, "").split("\r").at(-1)).join("\n").trimEnd();
}

export function terminalHtml(raw) {
  let color = "";
  let bold = false;
  // split() with a capture group alternates text and color codes.
  return terminalText(raw).split(COLOR_CODE).map((part, i) => {
    if (i % 2 === 0) {
      const style = (color ? `color:${color};` : "") + (bold ? "font-weight:700" : "");
      return part && style ? `<span style="${style}">${escapeHtml(part)}</span>` : escapeHtml(part);
    }
    const codes = part.split(";").map(Number);
    for (let c = 0; c < codes.length; c++) {
      const code = codes[c];
      if (code === 0) { color = ""; bold = false; }
      else if (code === 1) bold = true;
      else if (code === 22) bold = false;
      else if (code === 39) color = "";
      else if (code === 38 && codes[c + 1] === 2) { color = `rgb(${codes.slice(c + 2, c + 5).join(",")})`; c += 4; }
      else if (code === 38 || code === 48) c += codes[c + 1] === 2 ? 4 : 2;
      else if ((code >= 30 && code <= 37) || (code >= 90 && code <= 97)) color = COLORS[code % 10];
    }
    return "";
  }).join("");
}

export function pngSize(buffer) {
  if (buffer.length < 24 || buffer.toString("latin1", 1, 4) !== "PNG") return null;
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

function shotHtml(finding, side, dir) {
  const file = path.resolve(dir, finding[side]);
  if (isText(file)) {
    return { portrait: false, html: `<div class="term"><i></i><i></i><i></i><pre>${terminalHtml(fs.readFileSync(file, "utf8"))}</pre></div>` };
  }
  const data = fs.readFileSync(file);
  const { width, height } = pngSize(data);
  const box = finding.mark?.[side];
  const [x, y, w, h] = (Array.isArray(box) ? box : []).map(Number);
  const pct = (part, whole) => `${(100 * part) / whole}%`;
  const mark = [x, y, w, h].every(Number.isFinite)
    ? `<b style="left:${pct(x, width)};top:${pct(y, height)};width:${pct(w, width)};height:${pct(h, height)}"></b>` : "";
  return { portrait: height > width, html: `<div class="shot"><div><img src="data:image/png;base64,${data.toString("base64")}">${mark}</div></div>` };
}

export function pairHtml(finding, ledger, dir) {
  const t = labels(ledger.lang);
  const captions = { start: finding.steps?.join(" → "), before: finding.actual, after: finding.expected };
  const names = finding.status === "fixed" ? t : { ...t, before: t.today };
  const sides = Object.keys(captions).filter((side) => finding[side]);
  const shots = sides.map((side) => shotHtml(finding, side, dir));
  // Side by side only for phone captures: desktop screens in one row are unreadable in a PR column.
  const phone = shots.every((shot) => shot.portrait);
  const figures = sides.map((side, i) => `<figure class="${side}"><figcaption><span>${names[side]}</span>${escapeHtml(captions[side] ?? "")}</figcaption>${shots[i].html}</figure>`);
  return `<!doctype html><meta charset="utf-8"><style>
*{box-sizing:border-box}body{margin:0;background:#fff;color:#16202e;font:20px/1.4 system-ui,sans-serif}
main{width:1080px;padding:32px}h1{font-size:28px;margin:0 0 20px}
.pair{display:grid;gap:10px 28px;grid-template-columns:repeat(${phone ? sides.length : 1},1fr)}
figure{margin:0 0 18px;display:grid;grid-template-rows:subgrid;grid-row:span 2;align-items:start}
figcaption span{display:inline-block;margin-right:10px;padding:2px 12px;border-radius:6px;background:#475467;color:#fff;font-weight:700}
.before figcaption span{background:#b42318}.after figcaption span{background:#18794e}
.shot{border:1px solid #c5ccd6;overflow:hidden}.shot div{position:relative}.shot img{display:block;width:100%}
.shot b{position:absolute;outline:4px solid #475467;outline-offset:5px;border-radius:4px}.before .shot b{outline-color:#b42318}.after .shot b{outline-color:#18794e}
.term{background:#111821;color:#e6edf3;border-radius:10px;padding:14px 18px}.term i{display:inline-block;width:12px;height:12px;border-radius:50%;background:#5b6675;margin-right:7px}
pre{margin:12px 0 0;font:17px/1.45 ui-monospace,monospace;white-space:pre-wrap;overflow-wrap:anywhere}
</style><main><h1>${escapeHtml(finding.title)}</h1><div class="pair">${figures.join("")}</div></main>`;
}

// Runs in the page: cut the empty bottom of the screens, at the same height on every side.
function trimEmptyBottom() {
  const images = [...document.querySelectorAll(".shot img")];
  const used = images.map((img) => {
    const { naturalWidth: w, naturalHeight: h } = img;
    const ctx = Object.assign(document.createElement("canvas"), { width: w, height: h }).getContext("2d");
    ctx.drawImage(img, 0, 0);
    const px = new Uint32Array(ctx.getImageData(0, 0, w, h).data.buffer);
    let row = h - 1;
    while (row > 0 && px.subarray((row - 1) * w, row * w).every((p, x) => p === px[(h - 1) * w + x])) row--;
    return (row / h) * img.clientHeight;
  });
  const height = Math.max(260, ...used) + 40;
  for (const img of images) if (img.clientHeight > height) img.closest(".shot").style.height = `${height}px`;
}

export async function drawPairs(ledger, dir, out) {
  const browser = await openBrowser();
  fs.mkdirSync(out, { recursive: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1080, height: 800 }, deviceScaleFactor: 2 });
    for (const finding of ledger.findings.filter(isDrawn)) {
      await page.setContent(pairHtml(finding, ledger, dir));
      await page.evaluate(trimEmptyBottom);
      const file = path.join(out, finding.id + ".png");
      await page.locator("main").screenshot({ path: file });
      console.error("pair:", file);
    }
  } finally {
    await browser.close();
  }
}
