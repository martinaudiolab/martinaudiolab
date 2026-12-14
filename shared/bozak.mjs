// The Bozak archive (/bozak/): a home page, one page per collection (brochures, price lists, interviews, manuals,
// the technical library) with its documents grouped by decade, one page per document with the PDF readable in the
// page (assets/js/bozak-viewer.js), the Crossovers page (each crossover model's documents and photos; its documents
// have pages of their own) and the Drivers page. Built from site-data/bozak.json, which
// scripts/import-bozak.py writes, and the archive's text in the site content (the admin's Bozak Archive tab).
// Pure string code: the build supplies the data.

import { heroHtml, heroPreloadHtml, shell } from "./site-render.mjs";
import { assetUrl, jsUrl, pageUrl } from "./site-urls.mjs";

export const BOZAK_CATALOG_PATH = "site-data/bozak.json";
export const BOZAK_FOLDER = "bozak";
export const BOZAK_NAME = "Bozak Archive";
/** The home page's banner: the first Bozak catalog (1949), written by scripts/import-bozak.py. */
export const BOZAK_BANNER = "images/bozak/banner.jpg";

/** The collections, in menu order. `noun` names one document and several, for counts and descriptions. */
export const BOZAK_COLLECTIONS = [
  { key: "brochures", title: "Brochures", tab: "Brochures", noun: ["brochure", "brochures"], about: "Bozak sales brochures, catalogs and product sheets." },
  { key: "price-lists", title: "Price Lists", tab: "Price Lists", noun: ["price list", "price lists"], about: "Bozak price lists, year by year." },
  { key: "interviews", title: "Rudy Bozak: Interviews & Articles", tab: "Interviews", noun: ["article", "articles"], about: "Interviews with Rudy Bozak, and his own writing." },
  { key: "manuals", title: "Operating Manuals & Schematics", tab: "Manuals", noun: ["document", "documents"], about: "Operating and instruction manuals, schematics and wiring diagrams." },
  { key: "library", title: "Technical Library", tab: "Technical Library", noun: ["document", "documents"], about: "Articles and papers, building plans, bi-amping and patents." }
];
/** The Crossovers page, at /bozak/crossovers/: its documents are entries of the catalog, filed under its models. */
export const CROSSOVERS_PAGE = { key: "crossovers", title: "Crossovers", tab: "Crossovers", noun: ["document", "documents"], about: "Bozak crossover networks, model by model: schematics, photos and modifications." };
export const DRIVERS_PAGE = { key: "drivers", file: "bozak/drivers.html", title: "Drivers", tab: "Drivers" };
/** The archive's menu, and the order of the home page's cards. */
export const BOZAK_MENU = ["brochures", "crossovers", "drivers", "price-lists", "interviews", "manuals", "library"];

/** The decade groups, in order. A document's decade comes from its date (or its folder in the archive). */
export const DECADES = [
  ["1940s", "1940 – 1949"], ["1950s", "1950 – 1959"], ["1960s", "1960 – 1969"],
  ["1970s", "1970 – 1979"], ["1980s", "1980 onward"], ["undated", "Undated"]
];

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const FILE = /^bozak\/files\/[a-z0-9-]+\/[a-z0-9-]+(?:\/\d+)?\.(?:pdf|jpg|png)$/;
const THUMB = /^images\/bozak\/[a-z0-9-]+\/[a-z0-9-]+(?:\/\d+)?\.jpg$/;
const DECADE_KEYS = new Set(DECADES.map((d) => d[0]));
const text = (v, max) => (typeof v === "string" ? v.replace(/\r\n/g, "\n").trim().slice(0, max) : "");
const num = (v) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.round(v) : 0);

function picture(p) {
  const o = p && typeof p === "object" ? p : {};
  if (!FILE.test(o.file || "") || (o.thumb && !THUMB.test(o.thumb))) return null;
  return { file: o.file, thumb: o.thumb || "", width: num(o.width), height: num(o.height) };
}

/**
 * Reduces the catalog to known fields and safe paths. Entries that do not fit are dropped, so a hand edit gone
 * wrong costs one entry, never a broken page.
 */
export function normalizeCatalog(input) {
  const data = input && typeof input === "object" ? input : {};
  const crossovers = (Array.isArray(data.crossovers) ? data.crossovers : []).map((f) => {
    const fam = f && typeof f === "object" ? f : {};
    if (!SLUG.test(fam.key || "")) return null;
    const models = (Array.isArray(fam.models) ? fam.models : []).map((m) => {
      const o = m && typeof m === "object" ? m : {};
      return SLUG.test(o.key || "") ? { key: o.key, title: text(o.title, 80) || o.key } : null;
    }).filter(Boolean);
    return { key: fam.key, title: text(fam.title, 80) || fam.key, models };
  }).filter(Boolean);
  const modelKeys = new Set(crossovers.flatMap((f) => f.models.map((m) => m.key)));
  const keys = new Set(BOZAK_COLLECTIONS.map((c) => c.key).concat(CROSSOVERS_PAGE.key));
  const seen = new Set();
  const items = (Array.isArray(data.items) ? data.items : []).map((raw) => {
    const o = raw && typeof raw === "object" ? raw : {};
    if (!keys.has(o.collection) || !SLUG.test(o.slug || "") || !THUMB.test(o.thumb || "")) return null;
    if (seen.has(o.collection + "/" + o.slug)) return null;
    const type = ["pdf", "image", "gallery"].includes(o.type) ? o.type : null;
    if (!type) return null;
    const item = {
      collection: o.collection, slug: o.slug, type, title: text(o.title, 160) || o.slug,
      year: typeof o.year === "number" && o.year > 1900 && o.year < 2100 ? Math.round(o.year) : null,
      date: text(o.date, 40), decade: DECADE_KEYS.has(o.decade) ? o.decade : "undated",
      topic: text(o.topic, 40), description: text(o.description, 4000), thumb: o.thumb, bytes: num(o.bytes)
    };
    if (o.collection === CROSSOVERS_PAGE.key) {
      // the models it is filed under; one that is under none would not show anywhere
      item.models = [...new Set((Array.isArray(o.models) ? o.models : []).filter((k) => modelKeys.has(k)))];
      if (!item.models.length) return null;
    }
    if (type === "gallery") {
      item.pictures = (Array.isArray(o.pictures) ? o.pictures : []).map(picture).filter(Boolean).slice(0, 200);
      if (!item.pictures.length) return null;
    } else {
      if (!FILE.test(o.file || "") || (type === "pdf") !== o.file.endsWith(".pdf")) return null;
      item.file = o.file;
      item.pages = type === "pdf" ? Math.max(1, num(o.pages)) : 0;
      item.width = num(o.width);
      item.height = num(o.height);
    }
    seen.add(o.collection + "/" + o.slug);
    return item;
  }).filter(Boolean);
  const drivers = (Array.isArray(data.drivers) ? data.drivers : []).map((f) => {
    const fam = f && typeof f === "object" ? f : {};
    if (!SLUG.test(fam.key || "")) return null;
    const versions = (Array.isArray(fam.versions) ? fam.versions : []).map((v) => {
      const o = v && typeof v === "object" ? v : {};
      return SLUG.test(o.key || "") ? { key: o.key, title: text(o.title, 80) || o.key, pictures: (Array.isArray(o.pictures) ? o.pictures : []).map(picture).filter(Boolean) } : null;
    }).filter(Boolean);
    return { key: fam.key, title: text(fam.title, 80) || fam.key, versions };
  }).filter(Boolean);
  return { items, drivers, crossovers };
}

/** Oldest first; undated last; then by title. */
const byDate = (a, b) => (a.year ?? 9999) - (b.year ?? 9999) || a.title.localeCompare(b.title);

const collectionOf = (key) => (key === CROSSOVERS_PAGE.key ? CROSSOVERS_PAGE : BOZAK_COLLECTIONS.find((c) => c.key === key));
/** A crossover document has a page of its own; the Crossovers page shows its pictures and photo sets. */
const hasPage = (item) => item.collection !== CROSSOVERS_PAGE.key || item.type === "pdf";
const crossoverItems = (catalog, model) => catalog.items.filter((i) => i.collection === CROSSOVERS_PAGE.key && (!model || i.models.includes(model)));
const pictureCount = (items) => items.reduce((n, i) => n + (i.type === "image" ? 1 : i.type === "gallery" ? i.pictures.length : 0), 0);
const itemPath = (item) => BOZAK_FOLDER + "/" + item.collection + "/" + item.slug + ".html";
const collectionPath = (key) => BOZAK_FOLDER + "/" + key + "/index.html";
const megabytes = (bytes) => (bytes >= 1048576 ? (bytes / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(bytes / 1024)) + " KB");
const count = (n, noun) => n + " " + (n === 1 ? noun[0] : noun[1]);

/** "1955", "1974-75", or "Undated" */
const dateOf = (item) => item.date || (item.year ? String(item.year) : "Undated");

/** The span of years a set of documents covers: "1949 to 1992". */
function spanOf(items) {
  const years = items.map((i) => i.year).filter((y) => y);
  if (!years.length) return "";
  const lo = Math.min(...years);
  const hi = Math.max(...years);
  return lo === hi ? String(lo) : lo + " to " + hi;
}

/** What a document is, in a few words: "6 pages", "12 photos", "Picture". */
function extentOf(item) {
  if (item.type === "pdf") return count(item.pages, ["page", "pages"]);
  if (item.type === "gallery") return count(item.pictures.length, ["picture", "pictures"]);
  return "Picture";
}

/** Paragraphs separated by blank lines; single line breaks become <br>. */
const paragraphs = (value) => String(value || "").split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean)
  .map((p) => "<p>" + esc(p).replace(/\n/g, "<br>") + "</p>").join("");

/** The archive's own menu: the home page, then the collections and the Crossovers and Drivers pages (BOZAK_MENU). */
function tabsHtml(active) {
  const tab = (href, label, on) => '<a href="' + esc(pageUrl(href)) + '"' + (on ? ' class="on" aria-current="page"' : "") + ">" + esc(label) + "</a>";
  return '<div class="blog-sections bz-tabs" role="navigation" aria-label="' + BOZAK_NAME + '">' +
    tab(BOZAK_FOLDER + "/index.html", "Archive", active === "home") +
    BOZAK_MENU.map((key) => key === DRIVERS_PAGE.key
      ? tab(DRIVERS_PAGE.file, DRIVERS_PAGE.tab, active === key)
      : tab(collectionPath(key), collectionOf(key).tab, active === key)).join("") + "</div>";
}

/** Home > Bozak Archive > ... ; the last entry is the current page. */
function crumbsHtml(trail) {
  const sep = '<span aria-hidden="true">&rsaquo;</span>';
  const parts = [["index.html", "Home"], [BOZAK_FOLDER + "/index.html", BOZAK_NAME]].concat(trail);
  return '<div class="crumbs" role="navigation" aria-label="Breadcrumb">' + parts.map(([href, label], i) =>
    i === parts.length - 1 ? '<span aria-current="page">' + esc(label) + "</span>" : '<a href="' + esc(pageUrl(href)) + '">' + esc(label) + "</a>").join(sep) + "</div>";
}

/** A document's card in a collection grid: its cover, title, date and size. Data attributes feed the filters. */
function cardHtml(item) {
  const search = [item.title, dateOf(item), item.topic].join(" ").toLowerCase();
  return '<a class="bz-card" href="' + esc(pageUrl(itemPath(item))) + '" data-decade="' + esc(item.decade) + '"' +
    (item.topic ? ' data-topic="' + esc(item.topic) + '"' : "") + ' data-search="' + esc(search) + '">' +
    '<span class="bz-cover"><img src="' + esc(assetUrl(item.thumb)) + '" alt="" loading="lazy" decoding="async"></span>' +
    '<span class="bz-card-text"><span class="bz-card-title">' + esc(item.title) + "</span>" +
    '<span class="bz-card-meta">' + (item.collection === CROSSOVERS_PAGE.key && !item.year ? "" : esc(dateOf(item)) + " &middot; ") + esc(extentOf(item)) + "</span>" +
    (item.topic ? '<span class="bz-card-topic">' + esc(item.topic) + "</span>" : "") + "</span></a>";
}

/**
 * Photos that open enlarged (lightbox.js), each linking to its full-size file for visitors without JavaScript.
 * "grid": small pictures in rows (a driver's or a crossover's photos). "pages": each picture whole, one under the
 * other, like the pages of a document (a set of building plans, or a single picture). A picture's own `alt` wins.
 */
function photosHtml(pictures, label, layout) {
  const pages = layout === "pages";
  return '<figure class="bz-photos' + (pages ? " bz-column" : "") + '" data-gallery>' + pictures.map((p, i) => {
    const size = pages && p.width && p.height ? ' width="' + p.width + '" height="' + p.height + '"' : "";
    return '<a href="' + esc(assetUrl(p.file)) + '"><img src="' + esc(assetUrl(pages ? p.file : p.thumb || p.file)) + '" data-full="' + esc(assetUrl(p.file)) + '"' + size + ' alt="' +
      esc(p.alt || label + (pictures.length > 1 ? " (" + (i + 1) + " of " + pictures.length + ")" : "")) + '"' + (pages && i === 0 ? "" : ' loading="lazy"') + ' decoding="async"></a>';
  }).join("") + "</figure>";
}

/** The archive's menu and a collection's filters (bozak-archive.js), on every archive page. */
const ARCHIVE_JS = '<script src="' + jsUrl("bozak-archive.js") + '" defer></script>';
const archiveShell = (content, o) => shell(content, Object.assign({ bodyClass: "navbar bozak" }, o));

/** The archive's home page: the banner, the introduction, and a card for each collection and the Drivers page. */
export function renderBozakHome(content, catalog) {
  const b = content.bozak;
  const items = catalog.items;
  const slides = [{ image: BOZAK_BANNER, alt: "" }];
  const hero = heroHtml({
    slides, title: b.title, subtitle: "Rudy Bozak and his loudspeakers" + (spanOf(items) ? ", " + spanOf(items) : ""), label: b.title
  });
  // the cover stack shows three pictures spread across the list
  const spread = (list) => (list.length > 3 ? [list[0], list[Math.floor(list.length / 2)], list[list.length - 1]] : list);
  const shelf = (href, covers, title, about, meta) => '<a class="bz-shelf" href="' + esc(pageUrl(href)) + '"><span class="bz-stack">' +
    spread(covers).map((src) => '<img src="' + esc(assetUrl(src)) + '" alt="" loading="lazy" decoding="async">').join("") + "</span>" +
    '<span class="bz-shelf-text"><span class="bz-shelf-title">' + esc(title) + '</span><span class="bz-shelf-about">' + esc(about) + "</span>" +
    '<span class="bz-shelf-meta">' + esc(meta) + "</span></span></a>";
  const cards = BOZAK_MENU.map((key) => {
    if (key === DRIVERS_PAGE.key) {
      if (!catalog.drivers.length) return "";
      const pics = catalog.drivers.flatMap((f) => f.versions.flatMap((v) => v.pictures)).filter((p) => p.width >= 600);
      return shelf(DRIVERS_PAGE.file, pics.map((p) => p.thumb || p.file), DRIVERS_PAGE.title, b.drivers_intro,
        count(catalog.drivers.reduce((n, f) => n + f.versions.length, 0), ["version", "versions"]));
    }
    if (key === CROSSOVERS_PAGE.key) {
      const list = crossoverItems(catalog);
      if (!catalog.crossovers.length || !list.length) return "";
      const docs = list.filter((i) => i.type === "pdf").length;
      return shelf(collectionPath(key), list.filter((i) => i.type !== "pdf").map((i) => i.thumb), CROSSOVERS_PAGE.title, b.crossovers_intro,
        [docs ? count(docs, CROSSOVERS_PAGE.noun) : "", count(pictureCount(list), ["picture", "pictures"])].filter(Boolean).join(", "));
    }
    const c = collectionOf(key);
    const list = items.filter((i) => i.collection === key).sort(byDate);
    if (!list.length) return "";
    return shelf(collectionPath(key), list.map((i) => i.thumb), c.title, c.about, count(list.length, c.noun) + (spanOf(list) ? ", " + spanOf(list) : ""));
  }).join("");
  const inner = tabsHtml("home") + '<div class="bz-intro">' + paragraphs(b.intro) + "</div>" +
    '<div class="bz-shelves">' + cards + "</div>";
  return shell(content, {
    bodyClass: "home bozak",
    title: b.title + " - " + content.site_name,
    description: String(b.intro || b.title).split(/\n/)[0].slice(0, 200),
    inner,
    active: BOZAK_FOLDER + "/index.html",
    beforeMain: hero,
    head: heroPreloadHtml(slides),
    scripts: '<script src="' + jsUrl("hero.js") + '" defer></script>' + ARCHIVE_JS
  });
}

/** A collection page: its documents grouped by decade, with filters by decade, topic and text. */
export function renderBozakCollection(content, catalog, key) {
  const c = collectionOf(key);
  const list = catalog.items.filter((i) => i.collection === key).sort(byDate);
  const groups = DECADES.map(([decade, label]) => [decade, label, list.filter((i) => i.decade === decade)]).filter((g) => g[2].length);
  const topics = [...new Set(list.map((i) => i.topic).filter(Boolean))].sort();
  const chip = (attr, value, label, on) => '<button type="button" ' + attr + '="' + esc(value) + '"' + (on ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"') + ">" + esc(label) + "</button>";
  // the filters only work with JavaScript, so bozak-archive.js shows them
  const filters = '<div class="bz-filters" hidden>' +
    '<div class="bz-chips" role="group" aria-label="Decade">' + chip("data-decade", "all", "All", true) +
    groups.map(([decade, label]) => chip("data-decade", decade, decade === "undated" ? label : decade, false)).join("") + "</div>" +
    (topics.length > 1 ? '<div class="bz-chips" role="group" aria-label="Topic">' + chip("data-topic", "all", "All topics", true) + topics.map((t) => chip("data-topic", t, t, false)).join("") + "</div>" : "") +
    '<label class="bz-search"><span class="visually-hidden">Filter by title or model</span><input type="search" placeholder="Filter by title or model, such as B-4000" autocomplete="off"></label>' +
    "</div>";
  const sections = groups.map(([decade, label, docs]) =>
    '<section class="bz-decade" data-decade="' + esc(decade) + '" data-noun="' + esc(c.noun.join("|")) + '" aria-labelledby="d-' + esc(decade) + '"><h2 id="d-' + esc(decade) + '">' + esc(label) +
    ' <span class="bz-decade-count">' + esc(count(docs.length, c.noun)) + "</span></h2>" +
    '<div class="bz-grid">' + docs.map(cardHtml).join("") + "</div></section>").join("");
  const inner = crumbsHtml([[collectionPath(key), c.title]]) + tabsHtml(key) +
    '<header class="bz-head"><h1>' + esc(c.title) + "</h1><p>" + esc(c.about) + "</p>" +
    '<p class="bz-meta">' + esc(count(list.length, c.noun)) + (spanOf(list) ? ", " + esc(spanOf(list)) : "") + ". Select one to read it here.</p></header>" +
    filters + sections + '<p class="bz-none" hidden>Nothing matches. Try another decade or fewer letters.</p>';
  return archiveShell(content, {
    title: c.title + " - " + BOZAK_NAME + " - " + content.site_name,
    description: count(list.length, c.noun) + " from Bozak" + (spanOf(list) ? ", " + spanOf(list) : "") + ", to read online or download. " + c.about,
    inner,
    active: collectionPath(key),
    scripts: ARCHIVE_JS
  });
}

/** One document: its details, then the reader (a PDF), the picture, or the photo set; then the previous and next. */
/**
 * A PDF's text (scripts/ocr-bozak.py: "=== Page N ===" before each page's text) under the document, folded:
 * search engines read it, and so can a visitor looking for a model number. Most of it is OCR of old scans.
 */
export function documentTextHtml(text) {
  const pages = [];
  String(text || "").split(/^=== Page (\d+) ===$/m).forEach((part, i, all) => {
    if (i % 2 === 1 && all[i + 1] && all[i + 1].trim()) pages.push([part, all[i + 1].trim()]);
  });
  if (!pages.length) return "";
  return '<details class="bz-text"><summary>Text of this document</summary>' +
    '<p class="bz-text-note">Read from the scanned pages by machine (OCR), so expect misread words. The pages above are the original.</p>' +
    pages.map(([n, t]) => '<section><h2>Page ' + esc(n) + "</h2><p>" + esc(t).replace(/\n/g, "<br>") + "</p></section>").join("") +
    "</details>";
}

export function renderBozakItem(content, catalog, item, texts) {
  const c = collectionOf(item.collection);
  const list = catalog.items.filter((i) => i.collection === item.collection && hasPage(i)).sort(byDate);
  const at = list.indexOf(item);
  const prev = list[at - 1];
  const next = list[at + 1];
  const date = dateOf(item);
  const file = item.file ? assetUrl(item.file) : "";
  const kind = item.type === "pdf" ? "PDF" : item.type === "image" ? (item.file.endsWith(".png") ? "PNG" : "JPEG") : "";
  const facts = [extentOf(item), item.bytes ? megabytes(item.bytes) + (kind ? " " + kind : "") : "", item.topic].filter(Boolean).join(" &middot; ");
  let body;
  if (item.type === "pdf") {
    // Without JavaScript (or before the reader starts) the cover links to the PDF; bozak-viewer.js replaces it with
    // the pages. The viewer reads its page size from data-width/height so it can lay the pages out at once.
    body = '<div class="bz-viewer" data-pdf="' + esc(file) + '" data-pages="' + item.pages + '" data-width="' + item.width + '" data-height="' + item.height + '" data-title="' + esc(item.title) + '">' +
      '<a class="bz-fallback" href="' + esc(file) + '"><img src="' + esc(assetUrl(item.thumb)) + '" alt="Cover of ' + esc(item.title) + '">' +
      '<span>Open the PDF (' + esc(facts.replace(/ &middot; .*$/, "")) + ")</span></a></div>";
  } else if (item.type === "image") {
    body = photosHtml([{ file: item.file, thumb: "", width: item.width, height: item.height }], item.title, "pages");
  } else {
    body = photosHtml(item.pictures, item.title, "pages");
  }
  // "brochure · 1955"; a crossover document: "Crossovers · N-104, N-107"
  const models = item.models ? catalog.crossovers.flatMap((f) => f.models).filter((m) => item.models.includes(m.key)).map((m) => m.title) : [];
  const kicker = models.length ? esc(c.title) + " &middot; " + esc(models.join(", ")) + (date !== "Undated" ? " &middot; " + esc(date) : "")
    : esc(c.noun[0]) + " &middot; " + esc(date);
  const download = file ? '<a class="btn" href="' + esc(file) + '" download>Download ' + (item.type === "pdf" ? "PDF" : "picture") + "</a>" : "";
  const pager = '<nav class="bz-pager" aria-label="More ' + esc(c.noun[1]) + '">' +
    (prev ? '<a rel="prev" href="' + esc(pageUrl(itemPath(prev))) + '"><span>Previous</span>' + esc(prev.title) + " (" + esc(dateOf(prev)) + ")</a>" : "<span></span>") +
    (next ? '<a rel="next" href="' + esc(pageUrl(itemPath(next))) + '"><span>Next</span>' + esc(next.title) + " (" + esc(dateOf(next)) + ")</a>" : "<span></span>") + "</nav>";
  const inner = crumbsHtml([[collectionPath(item.collection), c.title], [itemPath(item), item.title]]) + tabsHtml(item.collection) +
    '<article class="bz-item"><header class="bz-head"><p class="bz-kicker">' + kicker + "</p>" +
    "<h1>" + esc(item.title) + "</h1>" + '<p class="bz-meta">' + facts + "</p>" +
    (item.description ? '<div class="bz-description">' + paragraphs(item.description) + "</div>" : "") +
    (download ? '<div class="bz-actions">' + download + "</div>" : "") + "</header>" + body +
    (item.type === "pdf" && texts ? documentTextHtml(texts[item.file]) : "") + pager + "</article>";
  const what = c.noun[0] === "document" ? "Bozak document" : "Bozak " + c.noun[0];
  return archiveShell(content, {
    title: item.title + (date !== "Undated" && !item.title.includes(date) ? " (" + date + ")" : "") + " - " + BOZAK_NAME + " - " + content.site_name,
    description: (item.description ? item.description.split("\n")[0] : item.title + (date !== "Undated" ? ", " + date : "") + ": a " + what + ", " + extentOf(item).toLowerCase() + ", to read online or download.").slice(0, 200),
    inner,
    active: itemPath(item),
    // the cover is the picture a shared link shows (site-head.mjs takes the preload hint first)
    head: '<link rel="preload" as="image" href="' + esc(assetUrl(item.type === "pdf" ? item.thumb : item.type === "image" ? item.file : item.pictures[0].thumb || item.pictures[0].file)) + '">',
    scripts: (item.type === "pdf" ? '<script type="module" src="' + jsUrl("bozak-viewer.js") + '"></script>' : "") +
      '<script src="' + jsUrl("lightbox.js") + '" defer></script>' + ARCHIVE_JS
  });
}

/** The Drivers page: each family of drivers, and each version with its text (Bozak Archive tab) and photos. */
export function renderBozakDrivers(content, catalog) {
  const b = content.bozak;
  const jump = '<nav class="bz-jump" aria-label="Driver families">' + catalog.drivers.map((f) => '<a href="#' + esc(f.key) + '">' + esc(f.title) + "</a>").join("") + "</nav>";
  const families = catalog.drivers.map((f) =>
    '<section class="bz-family" id="' + esc(f.key) + '" aria-labelledby="f-' + esc(f.key) + '"><h2 id="f-' + esc(f.key) + '">' + esc(f.title) + "</h2>" +
    f.versions.map((v) => '<section class="bz-version" id="' + esc(v.key) + '"><h3>' + esc(v.title) + "</h3>" +
      (b.versions[v.key] ? '<div class="bz-description">' + paragraphs(b.versions[v.key]) + "</div>" : "") +
      (v.pictures.length ? photosHtml(v.pictures, v.title, "grid") : "") + "</section>").join("") + "</section>").join("");
  const inner = crumbsHtml([[DRIVERS_PAGE.file, DRIVERS_PAGE.title]]) + tabsHtml(DRIVERS_PAGE.key) +
    '<header class="bz-head"><h1>' + DRIVERS_PAGE.title + "</h1>" + paragraphs(b.drivers_intro) + "</header>" + jump + families;
  const first = catalog.drivers.flatMap((f) => f.versions.flatMap((v) => v.pictures)).find((p) => p.width >= 600);
  return archiveShell(content, {
    title: "Bozak Drivers - " + BOZAK_NAME + " - " + content.site_name,
    description: String(b.drivers_intro || "The drivers Rudy Bozak designed.").split("\n")[0].slice(0, 200),
    inner,
    active: DRIVERS_PAGE.file,
    head: first ? '<link rel="preload" as="image" href="' + esc(assetUrl(first.thumb || first.file)) + '">' : "",
    scripts: '<script src="' + jsUrl("lightbox.js") + '" defer></script>' + ARCHIVE_JS
  });
}

/** A picture or photo set as pictures for photosHtml, each named for what it shows. */
function picturesOf(item) {
  if (item.type === "image") return [{ file: item.file, thumb: item.thumb, width: item.width, height: item.height, alt: item.title }];
  return item.pictures.map((p, i, all) => Object.assign({}, p, { alt: item.title + (all.length > 1 ? " (" + (i + 1) + " of " + all.length + ")" : "") }));
}

/**
 * The Crossovers page: each crossover model with its text (Bozak Archive tab), its documents (cards that open the
 * document's page and reader) and its photos (opening enlarged). A document can be under more than one model.
 */
export function renderBozakCrossovers(content, catalog) {
  const b = content.bozak;
  const page = CROSSOVERS_PAGE;
  const models = catalog.crossovers.flatMap((f) => f.models);
  const jump = '<nav class="bz-jump" aria-label="Crossover models">' + models.map((m) => '<a href="#' + esc(m.key) + '">' + esc(m.title) + "</a>").join("") + "</nav>";
  const modelHtml = (m) => {
    const list = crossoverItems(catalog, m.key);
    const docs = list.filter((i) => i.type === "pdf");
    const pictures = list.filter((i) => i.type !== "pdf").flatMap(picturesOf);
    return '<section class="bz-version" id="' + esc(m.key) + '"><h3>' + esc(m.title) + "</h3>" +
      (b.crossovers[m.key] ? '<div class="bz-description">' + paragraphs(b.crossovers[m.key]) + "</div>" : "") +
      (docs.length ? '<div class="bz-grid bz-docs">' + docs.map(cardHtml).join("") + "</div>" : "") +
      (pictures.length ? photosHtml(pictures, m.title, "grid") : "") + "</section>";
  };
  const families = catalog.crossovers.map((f) =>
    '<section class="bz-family" id="' + esc(f.key) + '" aria-labelledby="f-' + esc(f.key) + '"><h2 id="f-' + esc(f.key) + '">' + esc(f.title) + "</h2>" +
    f.models.map(modelHtml).join("") + "</section>").join("");
  const inner = crumbsHtml([[collectionPath(page.key), page.title]]) + tabsHtml(page.key) +
    '<header class="bz-head"><h1>' + esc(page.title) + "</h1>" + paragraphs(b.crossovers_intro) + "</header>" + jump + families;
  const first = crossoverItems(catalog).filter((i) => i.type !== "pdf").flatMap(picturesOf)[0];
  return archiveShell(content, {
    title: "Bozak Crossovers - " + BOZAK_NAME + " - " + content.site_name,
    description: String(b.crossovers_intro || page.about).split("\n")[0].slice(0, 200),
    inner,
    active: collectionPath(page.key),
    head: first ? '<link rel="preload" as="image" href="' + esc(assetUrl(first.thumb || first.file)) + '">' : "",
    scripts: '<script src="' + jsUrl("lightbox.js") + '" defer></script>' + ARCHIVE_JS
  });
}

/**
 * The crossover models, for the admin's Bozak Archive tab, which shows a text box for each. The build writes it to
 * site/bozak/crossovers.json.
 */
export function crossoverIndex(catalogInput) {
  const catalog = normalizeCatalog(catalogInput);
  return catalog.crossovers.map((f) => ({
    key: f.key, title: f.title, models: f.models.map((m) => {
      const list = crossoverItems(catalog, m.key);
      return { key: m.key, title: m.title, documents: list.filter((i) => i.type === "pdf").length, pictures: pictureCount(list) };
    })
  }));
}
export const CROSSOVER_INDEX_FILE = BOZAK_FOLDER + "/crossovers.json";

/**
 * The driver families and versions, for the admin's Bozak Archive tab, which shows a text box for each version.
 * The build writes it to site/bozak/drivers.json.
 */
export function driverIndex(catalogInput) {
  return normalizeCatalog(catalogInput).drivers.map((f) => ({
    key: f.key, title: f.title, versions: f.versions.map((v) => ({ key: v.key, title: v.title, pictures: v.pictures.length }))
  }));
}
export const DRIVER_INDEX_FILE = BOZAK_FOLDER + "/drivers.json";

/** Every archive page, as { "bozak/...html": html }. */
export function renderBozak(content, catalogInput, texts) {
  const catalog = normalizeCatalog(catalogInput);
  const pages = {};
  pages[BOZAK_FOLDER + "/index.html"] = renderBozakHome(content, catalog);
  for (const c of BOZAK_COLLECTIONS) {
    if (!catalog.items.some((i) => i.collection === c.key)) continue;
    pages[collectionPath(c.key)] = renderBozakCollection(content, catalog, c.key);
  }
  for (const item of catalog.items) if (hasPage(item)) pages[itemPath(item)] = renderBozakItem(content, catalog, item, texts);
  if (crossoverItems(catalog).length) pages[collectionPath(CROSSOVERS_PAGE.key)] = renderBozakCrossovers(content, catalog);
  if (catalog.drivers.length) pages[DRIVERS_PAGE.file] = renderBozakDrivers(content, catalog);
  return pages;
}
