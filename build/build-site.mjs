#!/usr/bin/env node
// Builds every page that depends on the editable site content.
//   - site/index.html, site/request.html, site/about.html   (generated)
//   - site/how-it-works.html, site/privacy.html              (generated: the admin's Pages tab)
//   - site/bozak/**/*.html                                   (generated: the Bozak archive, from site-data/bozak.json)
//   - site/shop/*.html                                       (generated from shop-data/items.json)
//   - every other page under site/                           (site name and navigation applied)
// Sources: site-data/site-content.json and shop-data/items.json.
// Usage, from the repository root:  node build/build-site.mjs
// The deploy workflow runs this before publishing, so edits saved in /admin go live.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { CONTENT_PATH, normalizeContent } from "../shared/site-content.mjs";
import { renderAbout, renderHome, renderInfoPage, renderRequest, applyGlobals } from "../shared/site-render.mjs";
import { INFO_PAGES } from "../shared/site-pages.mjs";
import { isShopPage, renderShop, validateShop } from "../shared/shop-render.mjs";
import { addPostHero, applyPostChrome, extractPostImages, lazyImages, listingsOf, normalizeCards, postBodyHtml, excerptOf, trimTrailingBlank } from "../shared/site-posts.mjs";
import { BLOG_HUB, SECTIONS } from "../shared/sections.mjs";
import { PUBLIC_SITE_URL, pageUrl } from "../shared/site-urls.mjs";
import { applyBlogHero, applyPostBar, markEmptyPage, renderBlogHub } from "../shared/site-blog.mjs";
import { BOZAK_CATALOG_PATH, BOZAK_FOLDER, CROSSOVER_INDEX_FILE, DRIVER_INDEX_FILE, renderBozak, crossoverIndex, driverIndex } from "../shared/bozak.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SITE = path.join(ROOT, "site");
const GENERATED = new Set(["index.html", "request.html", "about.html", BLOG_HUB.href, ...INFO_PAGES.map((p) => p.file)]);

function readJson(rel, fallback) {
  try { return JSON.parse(fs.readFileSync(path.join(ROOT, rel), "utf8")); }
  catch (error) {
    if (fallback !== undefined && error.code === "ENOENT") return fallback;
    console.error("Could not read " + rel + ": " + error.message);
    process.exit(1);
  }
}

function writeIfChanged(file, html) {
  const existing = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : null;
  const normalized = existing === null ? null : existing.split("\r\n").join("\n");
  if (normalized === html) return false;
  fs.writeFileSync(file, html);
  return true;
}

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? walk(full) : entry.name.endsWith(".html") ? [full] : [];
  });
}

const content = normalizeContent(readJson(CONTENT_PATH, {}));
let written = 0;

// 1. Shop pages and feed
const shopData = readJson("shop-data/items.json", { shop: {}, items: [] });
const check = validateShop(shopData, (p) => fs.existsSync(path.join(SITE, p)));
if (check.errors.length) {
  console.error("Shop not built. Fix these problems in shop-data/items.json:\n - " + check.errors.join("\n - "));
  process.exit(1);
}
const shopDir = path.join(SITE, "shop");
fs.mkdirSync(shopDir, { recursive: true });
const shopFiles = renderShop(shopData, { content });
for (const f of fs.readdirSync(shopDir)) {
  const p = path.join(shopDir, f);
  if (f.endsWith(".html") && !(f in shopFiles) && isShopPage(fs.readFileSync(p, "utf8"))) fs.unlinkSync(p);
}
for (const [name, html] of Object.entries(shopFiles)) if (writeIfChanged(path.join(shopDir, name), html)) written++;

// 2. Pages generated from the content file
const generated = { "index.html": renderHome(content), "request.html": renderRequest(content), "about.html": renderAbout(content) };
for (const p of INFO_PAGES) generated[p.file] = renderInfoPage(content, p.key);
for (const [name, html] of Object.entries(generated)) if (writeIfChanged(path.join(SITE, name), html)) written++;

// 2b. The Bozak archive: every page under site/bozak/ is generated, so a page whose document left the catalog goes
const bozakCatalog = readJson(BOZAK_CATALOG_PATH, { items: [], drivers: [], crossovers: [] });
// each PDF's text (scripts/ocr-bozak.py), keyed by the PDF's site path: shown under the document for search engines
const bozakTexts = {};
const textDir = path.join(ROOT, "site-data", "bozak-text");
if (fs.existsSync(textDir)) {
  for (const rel of fs.readdirSync(textDir, { recursive: true }).map((f) => String(f).split(path.sep).join("/"))) {
    if (!rel.endsWith(".txt")) continue;
    const file = path.join(textDir, rel);
    bozakTexts[BOZAK_FOLDER + "/files/" + rel.replace(/\.txt$/, ".pdf")] = fs.readFileSync(file, "utf8");
  }
}
const bozakPages = renderBozak(content, bozakCatalog, bozakTexts);
const bozakDir = path.join(SITE, BOZAK_FOLDER);
if (fs.existsSync(bozakDir)) {
  for (const file of walk(bozakDir)) {
    const rel = path.relative(SITE, file).split(path.sep).join("/");
    if (!(rel in bozakPages)) fs.unlinkSync(file);
  }
}
for (const [rel, html] of Object.entries(bozakPages)) {
  fs.mkdirSync(path.dirname(path.join(SITE, rel)), { recursive: true });
  if (writeIfChanged(path.join(SITE, rel), html)) written++;
  GENERATED.add(rel);
}
// the driver versions and crossover models, for the admin's Bozak Archive tab
fs.mkdirSync(bozakDir, { recursive: true });
if (writeIfChanged(path.join(SITE, DRIVER_INDEX_FILE), JSON.stringify(driverIndex(bozakCatalog), null, 2) + "\n")) written++;
if (writeIfChanged(path.join(SITE, CROSSOVER_INDEX_FILE), JSON.stringify(crossoverIndex(bozakCatalog), null, 2) + "\n")) written++;

// 3. Blog: section pages, post pages, the Restoration Blog landing page, and the admin's section dropdowns
const sectionIndexes = {};
for (const section of SECTIONS) {
  const folder = section.folder;
  const dir = path.join(SITE, folder);
  const file = path.join(dir, "index.html");
  if (!fs.existsSync(file)) continue;
  const raw = fs.readFileSync(file, "utf8");
  const crlf = raw.includes("\r\n");
  const before = crlf ? raw.split("\r\n").join("\n") : raw;
  let after = normalizeCards(before, {
    section,
    exists: (p) => fs.existsSync(path.join(SITE, p)),
    excerptFor: (slug) => {
      const page = path.join(dir, slug + ".html");
      return fs.existsSync(page) ? excerptOf(postBodyHtml(fs.readFileSync(page, "utf8"))) : "";
    }
  });
  after = applyBlogHero(after, content, section.key, section.name);   // the shared toolbar over this section's own banner
  after = markEmptyPage(after, listingsOf(after).length === 0);      // no posts yet: not for search engines
  if (after !== before) fs.writeFileSync(file, crlf ? after.split("\n").join("\r\n") : after);
  sectionIndexes[folder] = after;
  const listings = listingsOf(after);

  // every post page: the picture under its title, the breadcrumb, and older/newer links
  for (const name of fs.readdirSync(dir)) {
    const m = name.match(/^([a-z0-9]+(?:-[a-z0-9]+)*)\.html$/);
    if (!m || name === "index.html") continue;   // the section page itself is handled above
    const post = path.join(dir, name);
    const rawPost = fs.readFileSync(post, "utf8");
    const postCrlf = rawPost.includes("\r\n");
    const postBefore = postCrlf ? rawPost.split("\r\n").join("\n") : rawPost;
    // photos embedded in the page (posts published before they were stored as files) move into files of their
    // own, and the photos in the text load as they scroll into view
    let postAfter = postBefore;
    const body = postBodyHtml(postAfter);
    if (body) {
      const images = extractPostImages(body, folder, m[1]);
      for (const file of images.files) {
        const target = path.join(SITE, file.path);
        fs.mkdirSync(path.dirname(target), { recursive: true });
        const bytes = Buffer.from(file.data, "base64");
        if (!fs.existsSync(target) || !fs.readFileSync(target).equals(bytes)) fs.writeFileSync(target, bytes);
      }
      const lighter = lazyImages(trimTrailingBlank(images.html));
      if (lighter !== body) postAfter = postAfter.replace(body, () => lighter);
    }
    postAfter = addPostHero(postAfter, folder, m[1], (p) => fs.existsSync(path.join(SITE, p)));
    postAfter = applyPostChrome(postAfter, folder, m[1], listings);
    postAfter = applyPostBar(postAfter);
    if (postAfter !== postBefore) fs.writeFileSync(post, postCrlf ? postAfter.split("\n").join("\r\n") : postAfter);
  }
}
fs.mkdirSync(path.join(SITE, BLOG_HUB.folder), { recursive: true });
if (writeIfChanged(path.join(SITE, BLOG_HUB.href), renderBlogHub(content, sectionIndexes))) written++;

{
  // The Post Builder and Manage Blog Posts dropdowns list the sections from sections.mjs.
  const adminFile = path.join(SITE, "admin", "index.html");
  if (fs.existsSync(adminFile)) {
    const raw = fs.readFileSync(adminFile, "utf8");
    const crlf = raw.includes("\r\n");
    const before = crlf ? raw.split("\r\n").join("\n") : raw;
    const options = SECTIONS.map((s) => '<option value="' + s.key + '">' + s.name.replace(/&/g, "&amp;").replace(/</g, "&lt;") + "</option>").join("\n");
    // one banner slideshow editor per blog page: "all posts" first, then each section
    const esc = (v) => v.replace(/&/g, "&amp;").replace(/</g, "&lt;");
    const heroEditors = [["all", "All posts"]].concat(SECTIONS.map((s) => [s.key, s.name]))
      .map(([key, name]) => "<h3>" + esc(name) + '</h3>\n<div data-blog-hero="' + key + '"></div>').join("\n");
    const after = before
      .replace(/(<select id="category" required>)[\s\S]*?(<\/select>)/, (m, a, b) => a + "\n" + options + "\n" + b)
      .replace(/(<select id="manage-category">)[\s\S]*?(<\/select>)/, (m, a, b) => a + "\n" + options + "\n" + b)
      .replace(/(<!--blog-heroes-->)[\s\S]*?(<!--\/blog-heroes-->)/, (m, a, b) => a + "\n" + heroEditors + "\n" + b);
    if (after !== before) fs.writeFileSync(adminFile, crlf ? after.split("\n").join("\r\n") : after);
  }
}

// 4. Everything else: apply the global fields
let applied = 0;
for (const file of walk(SITE)) {
  const rel = path.relative(SITE, file).split(path.sep).join("/");
  if (GENERATED.has(rel)) continue;
  const raw = fs.readFileSync(file, "utf8");
  if (isShopPage(raw)) continue;
  const crlf = raw.includes("\r\n");
  const before = crlf ? raw.split("\r\n").join("\n") : raw;
  const after = applyGlobals(before, content, rel);
  if (after !== before) {
    fs.writeFileSync(file, crlf ? after.split("\n").join("\r\n") : after);
    applied++;
  }
}

// 5. robots.txt and sitemap.xml, for the public address in shared/site-urls.mjs. SITE_URL overrides it (the tests set
// it to another address, or to "" for no sitemap at all).
const siteUrl = (process.env.SITE_URL ?? PUBLIC_SITE_URL).trim().replace(/\/+$/, "");
const sectionFolders = SECTIONS.map((s) => s.folder);
// a blog page with no posts carries noindex (markEmptyPage), so it is left out of the sitemap too
const hasPosts = (folder) => sectionIndexes[folder] && listingsOf(sectionIndexes[folder]).length > 0;
const clean = [
  "/", "/shop/", ...(sectionFolders.some(hasPosts) ? ["/blog/"] : []), "/about", "/request", ...INFO_PAGES.map((p) => "/" + p.file.replace(/\.html$/, "")),
  ...Object.keys(shopFiles).filter((n) => n.endsWith(".html") && n !== "index.html").map((n) => "/shop/" + n.replace(/\.html$/, "")),
  ...Object.keys(bozakPages).map((rel) => pageUrl(rel))
];
for (const folder of sectionFolders) {
  const dir = path.join(SITE, folder);
  if (!fs.existsSync(dir)) continue;
  if (hasPosts(folder)) clean.push("/" + folder + "/");
  for (const name of fs.readdirSync(dir).sort()) {
    if (name.endsWith(".html") && name !== "index.html") clean.push("/" + folder + "/" + name.replace(/\.html$/, ""));
  }
}
const robots = "User-agent: *\nDisallow: /admin/\nDisallow: /admin\nDisallow: /admin.html\n" + (siteUrl ? "\nSitemap: " + siteUrl + "/sitemap.xml\n" : "");
writeIfChanged(path.join(SITE, "robots.txt"), robots);
if (siteUrl) {
  const xml = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    clean.map((u) => "  <url><loc>" + siteUrl + u + "</loc></url>").join("\n") + "\n</urlset>\n";
  writeIfChanged(path.join(SITE, "sitemap.xml"), xml);
} else if (fs.existsSync(path.join(SITE, "sitemap.xml"))) {
  fs.unlinkSync(path.join(SITE, "sitemap.xml"));
}

console.log("Site built from " + CONTENT_PATH + ": " + written + " generated page(s) updated, global fields applied to " + applied + " other page(s).");
check.warnings.forEach((w) => console.log("Warning: " + w));
