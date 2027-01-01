const USERNAME_PATTERN = /^[a-z0-9._]{1,30}$/i;
const RESERVED_PATHS = new Set([
  "accounts", "about", "developer", "directory", "direct", "explore", "p",
  "privacy", "reel", "reels", "stories", "tv", "web"
]);
const MAX_TOTAL_BYTES = 250 * 1024 * 1024;

function decodeEntities(value) {
  return String(value)
    .replace(/&amp;/gi, "&")
    .replace(/&#x2f;/gi, "/")
    .replace(/&#47;/g, "/")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/g, "'");
}

export function normalizeInstagramUsername(value) {
  if (typeof value !== "string" && typeof value !== "number") return null;
  let candidate = String(value).trim();
  if (!candidate) return null;
  candidate = decodeEntities(candidate).replace(/^@+/, "").trim();

  if (/^https?:\/\//i.test(candidate)) {
    try {
      const url = new URL(candidate);
      if (!/(^|\.)instagram\.com$/i.test(url.hostname)) return null;
      const parts = url.pathname.split("/").filter(Boolean);
      if (parts[0]?.toLowerCase() === "_u") parts.shift();
      candidate = parts[0] || "";
    } catch {
      return null;
    }
  } else {
    candidate = candidate.split(/[/?#]/, 1)[0].trim().replace(/^@+/, "");
  }

  if (!USERNAME_PATTERN.test(candidate)) return null;
  if (RESERVED_PATHS.has(candidate.toLowerCase())) return null;
  return candidate;
}

function directionForKey(key) {
  const normalized = String(key).toLowerCase().replace(/[^a-z0-9]/g, "");
  if (/^(relationships)?followers?(_\d+)?$/.test(normalized)) return "followers";
  if (/^(relationships)?following$/.test(normalized)) return "following";
  return null;
}

function detectRelationshipKinds(value, result = new Set()) {
  if (!value || typeof value !== "object") return result;
  if (Array.isArray(value)) {
    for (const item of value) detectRelationshipKinds(item, result);
    return result;
  }
  for (const [key, child] of Object.entries(value)) {
    const direction = directionForKey(key);
    if (direction) result.add(direction);
    if (child && typeof child === "object") detectRelationshipKinds(child, result);
  }
  return result;
}

function addRecordUsername(record, output) {
  if (!record || typeof record !== "object") return;
  const entries = Array.isArray(record.string_list_data) ? record.string_list_data : [];
  for (const entry of entries) {
    const username = normalizeInstagramUsername(entry?.value) ||
      normalizeInstagramUsername(entry?.href);
    if (username) {
      const key = username.toLowerCase();
      if (!output.has(key)) output.set(key, username);
      return;
    }
  }
  const username = normalizeInstagramUsername(record.username) ||
    normalizeInstagramUsername(record.title);
  if (username) {
    const key = username.toLowerCase();
    if (!output.has(key)) output.set(key, username);
  }
}

function collectJsonRelationships(root, direction, forceRelationshipRoot = false) {
  const found = new Map();

  function walk(node, insideRelationship) {
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node)) {
      for (const item of node) walk(item, insideRelationship);
      return;
    }

    if (insideRelationship) addRecordUsername(node, found);

    for (const [key, child] of Object.entries(node)) {
      const childDirection = directionForKey(key);
      if (childDirection === direction) {
        walk(child, true);
      } else if (!childDirection && insideRelationship) {
        if (key !== "string_list_data" && child && typeof child === "object") {
          walk(child, true);
        }
      } else if (!insideRelationship && child && typeof child === "object") {
        walk(child, false);
      }
    }
  }

  walk(root, forceRelationshipRoot);
  return found;
}

function extractHtmlUsernames(source) {
  const found = new Map();
  const anchorPattern = /<a\b[^>]*href\s*=\s*(["'])(.*?)\1[^>]*>/gi;
  let match;
  while ((match = anchorPattern.exec(source))) {
    const username = normalizeInstagramUsername(match[2]);
    if (username) found.set(username.toLowerCase(), username);
  }
  return found;
}

function extractDelimitedUsernames(source) {
  const found = new Map();
  const lines = source.replace(/^\uFEFF/, "").split(/\r?\n/);
  for (const line of lines) {
    const cells = line.split(",");
    for (const rawCell of cells) {
      const cell = rawCell.trim().replace(/^"(.*)"$/, "$1").replace(/""/g, '"');
      if (/^(username|user_name|handle|profile|profile_url|url)$/i.test(cell)) continue;
      const username = normalizeInstagramUsername(cell);
      if (username) {
        found.set(username.toLowerCase(), username);
        break;
      }
    }
  }
  return found;
}

function kindsFromFilename(fileName) {
  const base = String(fileName).split(/[\\/]/).pop().toLowerCase();
  const kinds = new Set();
  if (/followers?/.test(base)) kinds.add("followers");
  if (/following/.test(base)) kinds.add("following");
  return kinds;
}

function mergeMap(target, source) {
  for (const [key, value] of source) {
    if (!target.has(key)) target.set(key, value);
  }
}

export async function parseInstagramExportFiles(fileList) {
  const files = Array.from(fileList || []);
  if (!files.length) throw new Error("Choose the followers and following files from your extracted Instagram download.");

  const totalBytes = files.reduce((sum, file) => sum + (Number(file.size) || 0), 0);
  if (totalBytes > MAX_TOTAL_BYTES) {
    throw new Error("These selected files exceed 250 MB. Choose only the followers and following files, not the entire Instagram archive.");
  }

  const followers = new Map();
  const following = new Map();
  const usedFiles = [];
  const skippedFiles = [];

  for (const file of files) {
    const name = String(file.webkitRelativePath || file.name || "export file");
    const baseName = String(file.name || name).toLowerCase();
    const extension = baseName.includes(".") ? baseName.split(".").pop() : "";
    if (extension === "zip") {
      throw new Error("Extract the Instagram ZIP archive first, then choose the followers_and_following folder or its files.");
    }
    if (!["json", "html", "htm", "csv", "txt"].includes(extension)) {
      skippedFiles.push(name);
      continue;
    }

    const source = await file.text();
    if (!source.trim()) {
      skippedFiles.push(name);
      continue;
    }

    let data = null;
    if (extension === "json") {
      try {
        data = JSON.parse(source.replace(/^\uFEFF/, ""));
      } catch {
        throw new Error("Could not read " + baseName + " as JSON. Re-download the export or choose the matching HTML files.");
      }
    }

    const schemaKinds = data ? detectRelationshipKinds(data) : new Set();
    const fileKinds = kindsFromFilename(baseName);
    const kinds = schemaKinds.size ? schemaKinds : fileKinds;
    if (!kinds.size) {
      skippedFiles.push(name);
      continue;
    }

    let parsedAtLeastOneKind = false;
    for (const kind of kinds) {
      let entries;
      if (extension === "json") {
        const forceRoot = schemaKinds.size === 0 && fileKinds.has(kind);
        entries = collectJsonRelationships(data, kind, forceRoot);
      } else if (extension === "html" || extension === "htm") {
        entries = extractHtmlUsernames(source);
      } else {
        entries = extractDelimitedUsernames(source);
      }

      if (entries.size) {
        mergeMap(kind === "followers" ? followers : following, entries);
        parsedAtLeastOneKind = true;
      }
    }

    if (parsedAtLeastOneKind) usedFiles.push(name);
    else skippedFiles.push(name);
  }

  if (!followers.size || !following.size) {
    const missing = [];
    if (!followers.size) missing.push("followers file(s), such as followers_1.json");
    if (!following.size) missing.push("following.json");
    throw new Error(
      "I couldn't find both username lists. Missing " + missing.join(" and ") +
      ". Select all followers_*.json files plus following.json, or choose the extracted followers_and_following folder."
    );
  }

  return {
    followers: Array.from(followers.values()),
    following: Array.from(following.values()),
    files: usedFiles,
    skippedFiles
  };
}

function sorted(values) {
  return values.sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }));
}

export function compareInstagramRelationships({ followers, following }) {
  const followerMap = new Map();
  const followingMap = new Map();
  for (const raw of followers || []) {
    const username = normalizeInstagramUsername(raw);
    if (username) followerMap.set(username.toLowerCase(), username);
  }
  for (const raw of following || []) {
    const username = normalizeInstagramUsername(raw);
    if (username) followingMap.set(username.toLowerCase(), username);
  }

  const notFollowingBack = [];
  const youDontFollowBack = [];
  const mutual = [];

  for (const [key, username] of followingMap) {
    if (followerMap.has(key)) mutual.push(username);
    else notFollowingBack.push(username);
  }
  for (const [key, username] of followerMap) {
    if (!followingMap.has(key)) youDontFollowBack.push(username);
  }

  return {
    followerCount: followerMap.size,
    followingCount: followingMap.size,
    notFollowingBack: sorted(notFollowingBack),
    youDontFollowBack: sorted(youDontFollowBack),
    mutual: sorted(mutual)
  };
}
