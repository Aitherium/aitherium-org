import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const INDEXABLE_PAGES = [
  "index.html",
  "start.html",
  "about.html",
  "programs.html",
  "transparency.html",
  "get-involved.html",
  "news.html",
];
const ALL_PAGES = [...INDEXABLE_PAGES, "404.html"];

const DENY_HOSTS = new Set([
  "docs.aitherium.com",
  "status.aitherium.com",
  "demo.aitherium.com",
  "irc.aitherium.com",
]);

const RETIRED_PATTERNS = [
  /deepseek-v4(?:\.1)?-flash-pool/i,
  /aitherzeal[- ]35b[- ]v2(?:\.2)?/i,
  /aitherapex-284b/i,
  /AitherApex-284B/i,
];

function readText(rel) {
  return fs.readFileSync(path.join(ROOT, rel), "utf8");
}

function sha256Prefix10(rel) {
  const buf = fs.readFileSync(path.join(ROOT, rel));
  return crypto.createHash("sha256").update(buf).digest("hex").slice(0, 10);
}

// ── Minimal deterministic DOM harness to run app.js in Node vm ────────────────

function makeEl(attrs = {}) {
  const attrMap = new Map(Object.entries(attrs));
  const classes = new Set((attrs.class || "").split(/\s+/).filter(Boolean));
  const listeners = new Map();
  const children = [];
  const el = {
    dataset: {},
    textContent: "",
    innerHTML: "",
    hidden: false,
    children,
    classList: {
      add: (c) => classes.add(c),
      remove: (c) => classes.delete(c),
      toggle: (c, force) => {
        if (force === undefined) {
          if (classes.has(c)) { classes.delete(c); return false; }
          classes.add(c); return true;
        }
        if (force) classes.add(c); else classes.delete(c);
        return Boolean(force);
      },
      contains: (c) => classes.has(c),
    },
    getAttribute: (k) => (attrMap.has(k) ? attrMap.get(k) : null),
    setAttribute: (k, v) => { attrMap.set(k, String(v)); },
    addEventListener: (ev, fn) => {
      if (!listeners.has(ev)) listeners.set(ev, []);
      listeners.get(ev).push(fn);
    },
    dispatch: (ev, arg = {}) => {
      for (const fn of listeners.get(ev) || []) fn(arg);
    },
    querySelector: (sel) => el._selectors?.[sel] || null,
    querySelectorAll: (sel) => el._selectorsAll?.[sel] || [],
    scrollIntoView: () => {},
  };
  for (const [k, v] of Object.entries(attrs)) {
    if (k.startsWith("data-")) {
      const camel = k.slice(5).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
      el.dataset[camel] = String(v);
    }
  }
  return el;
}

function bootAppAt(initialNowMs, { withPeriodicTable = false } = {}) {
  let nowMs = initialNowMs;
  const intervals = new Map();
  let nextIntervalId = 1;
  let clearedIds = [];

  const pillText = makeEl();
  const copyEl = makeEl();
  const timerEl = makeEl();
  const ctaEl = makeEl({ href: "https://www.openaw.org/nixmas" });
  const liveCtaEl = makeEl({ href: "start.html" });
  liveCtaEl.hidden = true;

  const banner = makeEl({
    class: "nixmas-banner",
    "data-launch-at": "2027-01-01T16:00:00Z",
    "data-launch-state": "countdown",
  });
  banner._selectors = {
    "[data-nixmas-pill-text]": pillText,
    "[data-nixmas-copy]": copyEl,
    "[data-nixmas-countdown]": timerEl,
    "[data-nixmas-cta]": ctaEl,
    "[data-nixmas-live-cta]": liveCtaEl,
  };

  let table = null;
  let detail = null;
  let cells = [];
  if (withPeriodicTable) {
    const publicCell = makeEl({
      class: "el on",
      href: "https://github.com/Aitherium/awnix",
      "data-id": "awnix",
      "data-sy": "Nx",
      "data-kind": "base",
      "data-status": "public",
      "data-tagline": "Immutable agent Linux.",
      "data-install": "podman build -t awnix .",
      "data-repo": "https://github.com/Aitherium/awnix",
      "data-docs": "https://oss.aitherium.org/awnix/",
      "data-trust": "the box stayed clean",
      "data-check": "an immutable image",
    });
    const plannedCell = makeEl({
      class: "el",
      href: "#pt-detail",
      "data-id": "awiris",
      "data-sy": "Ar",
      "data-kind": "tool",
      "data-status": "planned",
      "data-tagline": "Style card and critique.",
      "data-install": "not on PyPI yet",
      "data-repo": "",
      "data-docs": "",
      "data-trust": "character consistency",
      "data-check": "a locked style card",
    });
    const mergedCell = makeEl({
      class: "el",
      href: "https://github.com/Aitherium/awcopilot",
      "data-id": "awsync",
      "data-sy": "Ay",
      "data-kind": "tool",
      "data-status": "merged into awcopilot",
      "data-tagline": "Merged into awcopilot.",
      "data-install": "",
      "data-repo": "https://github.com/Aitherium/awcopilot",
      "data-docs": "https://oss.aitherium.org/awcopilot/",
      "data-trust": "",
      "data-check": "",
    });
    cells = [publicCell, plannedCell, mergedCell];
    table = makeEl({ class: "pt" });
    table._selectorsAll = { ".el[data-id]": cells };
    table._selectors = { ".el.on[data-id]": publicCell };
    detail = makeEl({ class: "pt-detail", id: "pt-detail" });
  }

  const docEl = makeEl({ "data-theme": "light" });
  const document = {
    documentElement: docEl,
    getElementById: () => null,
    querySelector: (sel) => {
      if (sel === ".pt") return table;
      if (sel === ".pt-detail") return detail;
      return null;
    },
    querySelectorAll: (sel) => {
      if (sel === ".nixmas-banner") return [banner];
      return [];
    },
  };

  class MockDate extends Date {
    constructor(...args) {
      if (args.length === 0) super(nowMs);
      else super(...args);
    }
    static now() { return nowMs; }
  }

  const windowObj = {
    document,
    localStorage: { getItem: () => null, setItem: () => {} },
    setInterval: (fn, ms) => {
      const id = nextIntervalId++;
      intervals.set(id, { fn, ms });
      return id;
    },
    clearInterval: (id) => {
      clearedIds.push(id);
      intervals.delete(id);
    },
    setTimeout: (fn) => { fn(); return 1; },
    clearTimeout: () => {},
    matchMedia: () => ({ matches: false }),
    getComputedStyle: () => ({ getPropertyValue: () => "#F6F7F9" }),
  };

  const sandbox = {
    window: windowObj,
    document,
    Date: MockDate,
    Array,
    Object,
    String,
    Number,
    Math,
    RegExp,
    Boolean,
    Error,
    encodeURIComponent,
  };
  vm.createContext(sandbox);
  vm.runInContext(readText("app.js"), sandbox, { filename: "app.js" });

  return {
    window: windowObj,
    banner,
    pillText,
    copyEl,
    timerEl,
    ctaEl,
    liveCtaEl,
    detail,
    cells,
    intervals,
    clearedIds,
    setNow: (ms) => { nowMs = ms; },
    tickAll: () => {
      for (const { fn } of [...intervals.values()]) fn();
    },
  };
}

// ── Tests ─────────────────────────────────────────────────────────────────────

test("JS syntax parses cleanly for app.js and kit/spotlight.js", () => {
  for (const file of ["app.js", "kit/spotlight.js"]) {
    assert.doesNotThrow(() => new vm.Script(readText(file), { filename: file }), `${file} syntax error`);
  }
});

test("Jan 1, 2027 rollover: pre-launch countdown (Dec 30 & Dec 31 23:59:59 UTC)", () => {
  const dec30 = bootAppAt(Date.UTC(2026, 11, 30, 23, 59, 59));
  assert.equal(dec30.banner.getAttribute("data-launch-state"), "countdown");
  assert.equal(dec30.pillText.textContent, "25 DAYS OF NIXMAS");
  assert.equal(dec30.timerEl.textContent, "01d 16h 00m 01s");
  assert.doesNotMatch(dec30.timerEl.textContent, /-/);
  assert.equal(dec30.liveCtaEl.hidden, true);
  assert.equal(dec30.banner.classList.contains("is-live"), false);
  assert.equal(dec30.intervals.size, 1);

  const dec31End = bootAppAt(Date.UTC(2026, 11, 31, 23, 59, 59));
  assert.equal(dec31End.banner.getAttribute("data-launch-state"), "countdown");
  assert.equal(dec31End.timerEl.textContent, "00d 16h 00m 01s");
  assert.doesNotMatch(dec31End.timerEl.textContent, /-/);
});

test("Jan 1, 2027 rollover: midnight UTC transitions cleanly into launch-day with zero negative counters", () => {
  const midnight = bootAppAt(Date.UTC(2027, 0, 1, 0, 0, 0));
  assert.equal(midnight.banner.getAttribute("data-launch-state"), "launch-day");
  assert.equal(midnight.banner.classList.contains("is-launch-day"), true);
  assert.equal(midnight.banner.classList.contains("is-live"), false);
  assert.equal(midnight.pillText.textContent, "LAUNCH DAY · JAN 1, 2027");
  assert.match(midnight.copyEl.textContent, /today at 16:00 UTC/i);
  assert.equal(midnight.timerEl.textContent, "00d 16h 00m 00s");
  assert.doesNotMatch(midnight.timerEl.textContent, /-/);
  assert.equal(midnight.liveCtaEl.hidden, true);
  assert.equal(midnight.intervals.size, 1);
});

test("Jan 1, 2027 rollover: 15:59:59 -> 16:00:00 UTC flips to celebratory LIVE banner and clears interval", () => {
  const ctx = bootAppAt(Date.UTC(2027, 0, 1, 15, 59, 59));
  assert.equal(ctx.banner.getAttribute("data-launch-state"), "launch-day");
  assert.equal(ctx.timerEl.textContent, "00d 00h 00m 01s");
  assert.equal(ctx.intervals.size, 1);

  // Cross launch threshold on next 1-second tick
  ctx.setNow(Date.UTC(2027, 0, 1, 16, 0, 0));
  ctx.tickAll();

  assert.equal(ctx.banner.getAttribute("data-launch-state"), "live");
  assert.equal(ctx.banner.classList.contains("is-live"), true);
  assert.equal(ctx.banner.classList.contains("is-launch-day"), false);
  assert.equal(ctx.pillText.textContent, "LIVE NOW · JAN 1, 2027");
  assert.match(ctx.copyEl.textContent, /are live/i);
  assert.equal(ctx.timerEl.textContent, "LAUNCHED · LIVE");
  assert.equal(ctx.ctaEl.textContent, "Explore Launch →");
  assert.equal(ctx.liveCtaEl.hidden, false);
  assert.equal(ctx.intervals.size, 0, "interval must stop once live");
  assert.equal(ctx.clearedIds.length, 1);
});

test("Jan 1, 2027 rollover: post-launch load starts immediately LIVE with zero interval and zero negatives", () => {
  const weeksLater = bootAppAt(Date.UTC(2027, 0, 15, 12, 0, 0));
  assert.equal(weeksLater.banner.getAttribute("data-launch-state"), "live");
  assert.equal(weeksLater.banner.classList.contains("is-live"), true);
  assert.equal(weeksLater.timerEl.textContent, "LAUNCHED · LIVE");
  assert.doesNotMatch(weeksLater.timerEl.textContent, /-/);
  assert.equal(weeksLater.liveCtaEl.hidden, false);
  assert.equal(weeksLater.intervals.size, 0, "post-launch page load must not start a polling interval");
});

test("Periodic table inspector renders public, planned, and merged bricks without empty links", () => {
  const ctx = bootAppAt(Date.UTC(2026, 11, 30, 20, 0, 0), { withPeriodicTable: true });
  // Initial render is awnix (public)
  assert.match(ctx.detail.innerHTML, /https:\/\/github\.com\/Aitherium\/awnix/);
  assert.match(ctx.detail.innerHTML, /https:\/\/oss\.aitherium\.org\/awnix\//);

  // Focus planned brick (awiris): no empty href="", shows status badge + oss catalog link
  ctx.cells[1].dispatch("focus");
  assert.doesNotMatch(ctx.detail.innerHTML, /href=""/);
  assert.match(ctx.detail.innerHTML, /pt-status">planned</);
  assert.match(ctx.detail.innerHTML, /https:\/\/oss\.aitherium\.org\//);

  // Focus merged brick (awsync): shows merged badge + awcopilot target link
  ctx.cells[2].dispatch("focus");
  assert.match(ctx.detail.innerHTML, /merged into awcopilot/);
  assert.match(ctx.detail.innerHTML, /https:\/\/github\.com\/Aitherium\/awcopilot/);
});

test("All 8 HTML pages pass brand, Nixmas banner, SEO/OG, JSON-LD, a11y, asset stamps, and link hygiene", () => {
  const expectedStamps = {
    "theme.css": sha256Prefix10("theme.css"),
    "styles.css": sha256Prefix10("styles.css"),
    "app.js": sha256Prefix10("app.js"),
  };

  for (const page of ALL_PAGES) {
    const html = readText(page);

    // Brand tagline (PBS001)
    assert.match(html, /element of creation/i, `${page} missing 'The Element of Creation' brand line`);

    // Accessibility essentials
    assert.match(html, /<html lang="en">/, `${page} missing lang="en"`);
    assert.match(html, /class="fk-skip" href="#fk-main"/, `${page} missing skip link`);
    assert.match(html, /<main class="fk-window" id="fk-main">/, `${page} missing main landmark`);
    assert.match(html, /class="fk-subnav"/, `${page} missing mobile subnav`);
    assert.match(html, /<h1[\s>]/, `${page} missing h1`);

    // Nixmas / Jan 1 launch banner with canonical 16:00 UTC target
    assert.match(html, /id="nixmas-banner"/, `${page} missing #nixmas-banner`);
    assert.match(html, /data-launch-at="2027-01-01T16:00:00Z"/, `${page} wrong launch timestamp`);
    assert.match(html, /data-nixmas-pill-text/, `${page} missing data-nixmas-pill-text`);
    assert.match(html, /data-nixmas-copy/, `${page} missing data-nixmas-copy`);
    assert.match(html, /data-nixmas-countdown/, `${page} missing data-nixmas-countdown`);
    assert.match(html, /data-nixmas-cta/, `${page} missing data-nixmas-cta`);
    assert.match(html, /data-nixmas-live-cta/, `${page} missing data-nixmas-live-cta`);

    // SEO / OG / Twitter tags
    assert.match(html, /<title>[^<]+<\/title>/, `${page} missing title`);
    assert.match(html, /<meta name="description" content="[^"]+">/, `${page} missing description`);
    assert.match(html, /<meta property="og:title" content="[^"]+">/, `${page} missing og:title`);
    assert.match(html, /<meta property="og:description" content="[^"]+">/, `${page} missing og:description`);
    assert.match(html, /<meta property="og:image" content="https:\/\/aitherium\.org\/brand\/aither-icon-512\.png">/, `${page} missing og:image`);
    assert.match(html, /<meta name="twitter:card" content="summary">/, `${page} missing twitter:card`);
    assert.match(html, /<meta name="twitter:title" content="[^"]+">/, `${page} missing twitter:title`);
    assert.match(html, /<meta name="twitter:description" content="[^"]+">/, `${page} missing twitter:description`);

    if (page === "index.html") {
      assert.match(html, /<link rel="canonical" href="https:\/\/aitherium\.org\/">/, "index.html canonical must be root /");
      assert.match(html, /<meta property="og:url" content="https:\/\/aitherium\.org\/">/, "index.html og:url must be root /");
    } else if (page !== "404.html") {
      assert.match(html, new RegExp(`<link rel="canonical" href="https://aitherium\\.org/${page.replace(".", "\\.")}">`), `${page} canonical mismatch`);
    } else {
      assert.match(html, /<meta name="robots" content="noindex">/, "404.html must be noindex");
      const baseIdx = html.indexOf('<base href="/">');
      const firstRelIdx = html.indexOf('href="brand/');
      assert.ok(baseIdx > 0, '404.html must include <base href="/"> so nested missing paths resolve assets from root');
      assert.ok(baseIdx < firstRelIdx, '<base href="/"> must appear before relative links in 404.html <head>');
      assert.doesNotMatch(html, /<link[^>]+rel="stylesheet"[^>]+href="https?:\/\//i, "404.html must not load external stylesheets");
    }

    // Valid JSON-LD on indexable pages
    const ldMatches = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
    if (page !== "404.html") {
      assert.ok(ldMatches.length >= 1, `${page} missing JSON-LD`);
      for (const m of ldMatches) {
        assert.doesNotThrow(() => JSON.parse(m[1]), `${page} invalid JSON-LD`);
      }
    }

    // Valid Spotlight JSON index
    const fkIdx = html.match(/<script type="application\/json" id="fk-index">([\s\S]*?)<\/script>/);
    assert.ok(fkIdx, `${page} missing #fk-index`);
    const fkItems = JSON.parse(fkIdx[1]);
    assert.ok(Array.isArray(fkItems) && fkItems.length >= 10, `${page} #fk-index too small`);

    // Exact asset cache stamps
    for (const [asset, hash] of Object.entries(expectedStamps)) {
      const re = new RegExp(`(?:href|src)="${asset.replace(".", "\\.")}\\?v=${hash}"`);
      assert.match(html, re, `${page} has stale stamp for ${asset} (expected ${hash})`);
    }

    // Unique id attributes
    const ids = new Set();
    for (const m of html.matchAll(/\sid="([^"]+)"/g)) {
      assert.ok(!ids.has(m[1]), `${page} has duplicate id="${m[1]}"`);
      ids.add(m[1]);
    }

    // Relative links/assets exist & same-page anchors resolve
    for (const m of html.matchAll(/\b(?:href|src)="([^"]+)"/g)) {
      const ref = m[1];
      if (/^(https?:|mailto:|data:|javascript:)/i.test(ref)) continue;
      if (ref.startsWith("#")) {
        assert.ok(ids.has(ref.slice(1)), `${page} broken fragment ${ref}`);
        continue;
      }
      const [filePart] = ref.split(/[?#]/);
      assert.ok(fs.existsSync(path.join(ROOT, filePart)), `${page} missing local asset ${ref}`);
    }

    // External URL hygiene: no denylisted hosts, no dead wesyn.org, no openaw.org/partners cutoff, no private AitherOS repo
    for (const m of html.matchAll(/href="(https:\/\/[^"#]+)"/g)) {
      const url = new URL(m[1]);
      assert.ok(!DENY_HOSTS.has(url.hostname), `${page} links denylisted host ${url.hostname}`);
      assert.notEqual(url.hostname, "wesyn.org", `${page} links SSL-525 wesyn.org instead of wesyn.aitherium.com`);
      assert.ok(!(url.hostname === "www.openaw.org" && url.pathname === "/partners"), `${page} links cutoff openaw.org/partners`);
      assert.ok(!(url.hostname === "github.com" && url.pathname.toLowerCase() === "/aitherium/aitheros"), `${page} links private/404 github.com/Aitherium/AitherOS`);
    }

    // Zero retired model strings
    for (const pat of RETIRED_PATTERNS) {
      assert.doesNotMatch(html, pat, `${page} contains retired model match ${pat}`);
    }

    // Balanced structural tags
    for (const tag of ["html", "head", "body", "header", "main", "footer", "section", "table", "ul", "ol"]) {
      const opens = (html.match(new RegExp(`<${tag}(?:\\s|>)`, "g")) || []).length;
      const closes = (html.match(new RegExp(`</${tag}>`, "g")) || []).length;
      assert.equal(opens, closes, `${page} unbalanced <${tag}> (${opens} open vs ${closes} close)`);
    }
  }
});

test("index.html carries all Jan 1 launch cross-links (AitherOS, openAW, Eusyra, a30.sh, oss.aitherium.org)", () => {
  const html = readText("index.html");
  for (const href of [
    "https://aitherium.io/",
    "https://aitherium.com/os/",
    "https://www.openaw.org/",
    "https://www.openaw.org/nixmas",
    "https://eusyra.com/",
    "https://shop.eusyra.com/",
    "https://a30.sh/",
    "https://oss.aitherium.org/",
    "https://github.com/Aitherium/openaw",
    "https://github.com/Aitherium/eusyra",
    "https://github.com/Aitherium/awzeal-core",
    "https://wesyn.aitherium.com/",
    "https://developer.aitherium.com/partners",
  ]) {
    assert.ok(html.includes(`href="${href}"`), `index.html missing required cross-link ${href}`);
  }
});

test("107 canonical bricks snapshot, periodic table cells, unique symbols, and zero non-public 404 repo links", () => {
  const src = JSON.parse(readText("scripts/bricks_source.json"));
  const snap = JSON.parse(readText("scripts/bricks.json"));
  assert.equal(src.count, 107);
  assert.equal(src.bricks.length, 107);
  assert.equal(snap.count, 107);
  assert.equal(snap.bricks.length, 107);

  const publicBricks = snap.bricks.filter((b) => b.status === "public");
  assert.equal(publicBricks.length, 98);

  const html = readText("index.html");
  const cells = [...html.matchAll(/<a class="el(?:\s+on)?" href="([^"]+)"[^>]*data-id="([^"]+)" data-sy="([^"]+)" data-status="([^"]+)"/g)];
  assert.equal(cells.length, 107, "Periodic table must render all 107 canonical bricks");

  const symbols = new Set(["Ai"]);
  const byId = new Map(snap.bricks.map((b) => [b.id, b]));
  for (const [, href, id, sy] of cells) {
    assert.ok(!symbols.has(sy), `Duplicate element symbol '${sy}' on brick '${id}' (or collision with Element 0 'Ai')`);
    symbols.add(sy);
    const brick = byId.get(id);
    assert.ok(brick, `Unknown brick '${id}' in index.html`);
    if (brick.repo_ok) {
      assert.equal(href, `https://github.com/Aitherium/${id}`);
    } else if (brick.merged_into) {
      assert.equal(href, `https://github.com/Aitherium/${brick.merged_into}`);
    } else {
      assert.equal(href, "#pt-detail", `Non-public brick '${id}' must not link to a 404 GitHub URL`);
    }
  }
});

test("data/money-record.json and cryptographic data/awseal.json digests match bytes on disk", () => {
  const record = JSON.parse(readText("data/money-record.json"));
  const seal = JSON.parse(readText("data/awseal.json"));
  assert.equal(seal.version, 1);
  assert.equal(record.record_count, record.entries.length);
  for (const [fname, expectedHash] of Object.entries(seal.files)) {
    const actual = crypto.createHash("sha256").update(fs.readFileSync(path.join(ROOT, "data", fname))).digest("hex");
    assert.equal(actual, expectedHash, `data/awseal.json digest mismatch for data/${fname}`);
  }
});

test("sitemap.xml, robots.txt, and CONTRIBUTING.md license consistency", () => {
  const sitemap = readText("sitemap.xml");
  assert.match(sitemap, /<loc>https:\/\/aitherium\.org\/<\/loc>/);
  assert.doesNotMatch(sitemap, /index\.html/);
  assert.doesNotMatch(sitemap, /404\.html/);
  for (const p of INDEXABLE_PAGES.slice(1)) {
    assert.ok(sitemap.includes(`<loc>https://aitherium.org/${p}</loc>`), `sitemap.xml missing ${p}`);
  }

  const robots = readText("robots.txt");
  assert.match(robots, /Sitemap:\s*https:\/\/aitherium\.org\/sitemap\.xml/);

  const contrib = readText("CONTRIBUTING.md");
  assert.match(contrib, /MITNC-1\.0/);
  assert.doesNotMatch(contrib, /Apache-2\.0 licence\]\(LICENSE\)/i);
});
