import fs from "node:fs";
import path from "node:path";

const BROAD_PATTERNS = new Set(["<all_urls>", "*://*/*", "http://*/*", "https://*/*", "*://*"]);
const RISKY_PERMISSIONS = new Map([
  ["debugger", "can attach to and inspect other tabs"],
  ["nativeMessaging", "can launch or talk to a native host outside the extension sandbox"],
  ["proxy", "can route or intercept network traffic"],
  ["management", "can list, enable, and disable other extensions"],
  ["cookies", "can read and write cookies for granted hosts"],
]);

export class ExtensionInputError extends Error {}

function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function stringList(value) {
  return Array.isArray(value) ? value.filter((item) => typeof item === "string") : [];
}

export function addFinding(findings, severity, code, file, message, line) {
  findings.push({ severity, code, file, message, ...(line ? { line } : {}) });
}

function broadPatterns(patterns) {
  return patterns.filter((pattern) => BROAD_PATTERNS.has(pattern.trim()));
}

function referenceFiles(root, relative, where, findings) {
  if (typeof relative !== "string" || !relative.trim()) {
    addFinding(findings, "error", "manifest-field", "manifest.json", `${where} must be a non-empty relative path`);
    return;
  }
  const normalized = relative.replaceAll("\\", "/");
  const resolved = path.resolve(root, normalized);
  const inside = resolved === root || resolved.startsWith(`${root}${path.sep}`);
  if (!inside || path.isAbsolute(normalized)) {
    addFinding(findings, "error", "manifest-path-escape", "manifest.json", `${where} '${relative}' escapes the extension directory`);
    return;
  }
  if (!fs.existsSync(resolved) || !fs.statSync(resolved).isFile()) {
    addFinding(findings, "error", "missing-file", "manifest.json", `${where} references missing file '${relative}'`);
  }
}

function checkCsp(policy, findings) {
  const directives = new Map();
  for (const part of policy.split(";")) {
    const tokens = part.trim().split(/\s+/).filter(Boolean);
    if (tokens.length) directives.set(tokens[0].toLowerCase(), tokens.slice(1));
  }
  const sources = directives.get("script-src") ?? directives.get("default-src") ?? ["'self'"];
  for (const source of sources) {
    const lower = source.toLowerCase();
    if (lower === "'unsafe-eval'") {
      addFinding(findings, "error", "csp-unsafe-eval", "manifest.json", "extension_pages CSP allows 'unsafe-eval'");
    } else if (lower === "'unsafe-inline'") {
      addFinding(findings, "error", "csp-unsafe-inline", "manifest.json", "extension_pages CSP allows 'unsafe-inline'");
    } else if (!lower.startsWith("'") && lower !== "none") {
      addFinding(findings, "error", "csp-remote-script", "manifest.json", `extension_pages CSP allows script source '${source}'; only 'self' and local bundles belong there`);
    }
  }
}

export function loadExtensionManifest(directory) {
  const root = path.resolve(directory);
  if (!fs.existsSync(root) || !fs.statSync(root).isDirectory()) {
    throw new ExtensionInputError(`extension directory not found: ${directory}`);
  }
  const manifestPath = path.join(root, "manifest.json");
  if (!fs.existsSync(manifestPath) || !fs.statSync(manifestPath).isFile()) {
    throw new ExtensionInputError(`missing manifest.json in ${directory}`);
  }
  let manifest;
  try {
    manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  } catch (error) {
    throw new ExtensionInputError(`manifest.json is not valid JSON: ${error.message}`);
  }
  if (!isObject(manifest)) throw new ExtensionInputError("manifest.json must be a JSON object");
  return { root, manifest };
}

export function inspectManifest(root, manifest) {
  const findings = [];

  if (manifest.manifest_version !== 3) {
    addFinding(findings, "error", "manifest-v3", "manifest.json", `manifest_version must be 3; got ${JSON.stringify(manifest.manifest_version)}`);
  }
  for (const field of ["name", "version"]) {
    if (typeof manifest[field] !== "string" || !manifest[field].trim()) {
      addFinding(findings, "error", "manifest-field", "manifest.json", `${field} must be a non-empty string`);
    }
  }

  const permissions = manifest.permissions === undefined ? [] : manifest.permissions;
  if (!Array.isArray(permissions)) {
    addFinding(findings, "error", "manifest-field", "manifest.json", "permissions must be an array");
  } else {
    for (const permission of permissions) {
      const reason = RISKY_PERMISSIONS.get(permission);
      if (reason) {
        addFinding(findings, "warning", "risky-permission", "manifest.json", `permission '${permission}' ${reason}; keep it only with a written need`);
      }
    }
  }

  for (const field of ["host_permissions", "optional_host_permissions"]) {
    if (manifest[field] === undefined) continue;
    if (!Array.isArray(manifest[field])) {
      addFinding(findings, "error", "manifest-field", "manifest.json", `${field} must be an array`);
      continue;
    }
    for (const pattern of broadPatterns(stringList(manifest[field]))) {
      addFinding(findings, "warning", "broad-host-permission", "manifest.json", `${field} includes '${pattern}'; prefer activeTab or narrow origins`);
    }
  }

  const background = manifest.background;
  if (isObject(background)) {
    if (background.scripts !== undefined) {
      addFinding(findings, "error", "manifest-v3", "manifest.json", "background.scripts is a Manifest V2 pattern; use background.service_worker");
    }
    if (background.service_worker !== undefined) {
      referenceFiles(root, background.service_worker, "background.service_worker", findings);
    }
  }
  if (isObject(manifest.action) && manifest.action.default_popup !== undefined) {
    referenceFiles(root, manifest.action.default_popup, "action.default_popup", findings);
  }
  if (typeof manifest.options_page === "string") referenceFiles(root, manifest.options_page, "options_page", findings);
  if (isObject(manifest.options_ui) && manifest.options_ui.page !== undefined) {
    referenceFiles(root, manifest.options_ui.page, "options_ui.page", findings);
  }
  if (isObject(manifest.side_panel) && manifest.side_panel.default_path !== undefined) {
    referenceFiles(root, manifest.side_panel.default_path, "side_panel.default_path", findings);
  }
  if (typeof manifest.devtools_page === "string") referenceFiles(root, manifest.devtools_page, "devtools_page", findings);
  if (isObject(manifest.chrome_url_overrides)) {
    for (const [target, page] of Object.entries(manifest.chrome_url_overrides)) {
      referenceFiles(root, page, `chrome_url_overrides.${target}`, findings);
    }
  }

  if (manifest.content_scripts !== undefined && !Array.isArray(manifest.content_scripts)) {
    addFinding(findings, "error", "manifest-field", "manifest.json", "content_scripts must be an array");
  } else if (Array.isArray(manifest.content_scripts)) {
    manifest.content_scripts.forEach((entry, index) => {
      if (!isObject(entry)) {
        addFinding(findings, "error", "manifest-field", "manifest.json", `content_scripts[${index}] must be an object`);
        return;
      }
      const matches = Array.isArray(entry.matches) ? stringList(entry.matches) : [];
      if (matches.length === 0) {
        addFinding(findings, "error", "manifest-field", "manifest.json", `content_scripts[${index}].matches must list at least one pattern`);
      }
      for (const pattern of broadPatterns(matches)) {
        addFinding(findings, "warning", "broad-content-match", "manifest.json", `content_scripts[${index}].matches includes '${pattern}'; inject only where the feature needs it`);
      }
      for (const extension of ["js", "css"]) {
        if (entry[extension] === undefined) continue;
        if (!Array.isArray(entry[extension])) {
          addFinding(findings, "error", "manifest-field", "manifest.json", `content_scripts[${index}].${extension} must be an array`);
          continue;
        }
        stringList(entry[extension]).forEach((file, fileIndex) => {
          referenceFiles(root, file, `content_scripts[${index}].${extension}[${fileIndex}]`, findings);
        });
      }
    });
  }

  if (Array.isArray(manifest.web_accessible_resources)) {
    manifest.web_accessible_resources.forEach((entry, index) => {
      if (!isObject(entry)) {
        addFinding(findings, "error", "manifest-field", "manifest.json", `web_accessible_resources[${index}] must be an object`);
        return;
      }
      const matches = Array.isArray(entry.matches) ? stringList(entry.matches) : [];
      if (matches.length === 0) {
        addFinding(findings, "error", "manifest-field", "manifest.json", `web_accessible_resources[${index}].matches must list at least one pattern`);
      }
      for (const pattern of broadPatterns(matches)) {
        addFinding(findings, "warning", "web-accessible-wildcard", "manifest.json", `web_accessible_resources[${index}].matches exposes resources to '${pattern}'`);
      }
      for (const resource of stringList(entry.resources)) {
        if (resource.includes("*")) {
          addFinding(findings, "warning", "web-accessible-wildcard", "manifest.json", `web_accessible_resources[${index}].resources uses wildcard '${resource}'`);
        }
      }
    });
  }

  const csp = manifest.content_security_policy;
  if (typeof csp === "string") {
    checkCsp(csp, findings);
  } else if (isObject(csp)) {
    if (typeof csp.extension_pages === "string") checkCsp(csp.extension_pages, findings);
    else addFinding(findings, "warning", "csp-missing", "manifest.json", "content_security_policy has no extension_pages policy; rely on the default only knowingly");
  }

  return findings;
}
