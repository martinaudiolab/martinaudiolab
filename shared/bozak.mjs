// The Bozak archive (/bozak/): a home page, one page per collection (brochures, price lists, interviews, manuals,
// the technical library) with its documents grouped by decade, one page per document with the PDF readable in the
// page (assets/js/bozak-viewer.js), and the Transducers page. Built from site-data/bozak.json, which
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
  { key: "library", title: "Technical Library", tab: "Technical Library", noun: ["document", "documents"], about: "Articles and papers, building plans, crossover networks, bi-amping and patents." }
];
export const TRANSDUCERS_PAGE = { key: "transducers", file: "bozak/transducers.html", title: "Transducers", tab: "Transducers" };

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
  const keys = new Set(BOZAK_COLLECTIONS.map((c) => c.key));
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
  const transducers = (Array.isArray(data.transducers) ? data.transducers : []).map((f) => {
    const fam = f && typeof f === "object" ? f : {};
    if (!SLUG.test(fam.key || "")) return null;
    const versions = (Array.isArray(fam.versions) ? fam.versions : []).map((v) => {
      const o = v && typeof v === "object" ? v : {};
      return SLUG.test(o.key || "") ? { key: o.key, title: text(o.title, 80) || o.key, pictures: (Array.isArray(o.pictures) ? o.pictures : []).map(picture).filter(Boolean) } : null;
    }).filter(Boolean);
    return { key: fam.key, title: text(fam.title, 80) || fam.key, versions };
  }).filter(Boolean);
  return { items, transducers };
}

/** Oldest first; undated last; then by title. */
const byDate = (a, b) => (a.year ?? 9999) - (b.year ?? 9999) || a.title.localeCompare(b.title);

const collectionOf = (key) => BOZAK_COLLECTIONS.find((c) => c.key === key);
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

/** The archive's own menu: the home page, each collection and the Transducers page, with the current one marked. */
function tabsHtml(active) {
  const tab = (href, label, on) => '<a href="' + esc(pageUrl(href)) + '"' + (on ? ' class="on" aria-current="page"' : "") + ">" + esc(label) + "</a>";
  return '<div class="blog-sections bz-tabs" role="navigation" aria-label="' + BOZAK_NAME + '">' +
    tab(BOZAK_FOLDER + "/index.html", "Archive", active === "home") +
    BOZAK_COLLECTIONS.map((c) => tab(collectionPath(c.key), c.tab, active === c.key)).join("") +
    tab(TRANSDUCERS_PAGE.file, TRANSDUCERS_PAGE.tab, active === TRANSDUCERS_PAGE.key) + "</div>";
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
    '<span class="bz-card-meta">' + esc(dateOf(item)) + " &middot; " + esc(extentOf(item)) + "</span>" +
    (item.topic ? '<span class="bz-card-topic">' + esc(item.topic) + "</span>" : "") + "</span></a>";
}

/**
 * Photos that open enlarged (lightbox.js), each linking to its full-size file for visitors without JavaScript.
 * "grid": small pictures in rows (a driver's photos). "pages": each picture whole, one under the other, like the
 * pages of a document (a set of building plans or crossover photos, or a single picture).
 */
function photosHtml(pictures, label, layout) {
  const pages = layout === "pages";
  return '<figure class="bz-photos' + (pages ? " bz-column" : "") + '" data-gallery>' + pictures.map((p, i) => {
    const size = pages && p.width && p.height ? ' width="' + p.width + '" height="' + p.height + '"' : "";
    return '<a href="' + esc(assetUrl(p.file)) + '"><img src="' + esc(assetUrl(pages ? p.file : p.thumb || p.file)) + '" data-full="' + esc(assetUrl(p.file)) + '"' + size + ' alt="' +
      esc(label + (pictures.length > 1 ? " (" + (i + 1) + " of " + pictures.length + ")" : "")) + '"' + (pages && i === 0 ? "" : ' loading="lazy"') + ' decoding="async"></a>';
  }).join("") + "</figure>";
}

/** The archive's menu and a collection's filters (bozak-archive.js), on every archive page. */
const ARCHIVE_JS = '<script src="' + jsUrl("bozak-archive.js") + '" defer></script>';
const archiveShell = (content, o) => shell(content, Object.assign({ bodyClass: "navbar bozak" }, o));

/** The archive's home page: the banner, the introduction, and a card for each collection and the Transducers page. */
export function renderBozakHome(content, catalog) {
  const b = content.bozak;
  const items = catalog.items;
  const slides = [{ image: BOZAK_BANNER, alt: "" }];
  const hero = heroHtml({
    slides, title: b.title, subtitle: "Rudy Bozak and his loudspeakers" + (spanOf(items) ? ", " + spanOf(items) : ""), label: b.title,
    actions: [{ label: "Browse the brochures", href: collectionPath("brochures"), primary: true }, { label: "Transducers", href: TRANSDUCERS_PAGE.file }]
  });
  const covers = (list) => list.slice(0, 3).map((i) => '<img src="' + esc(assetUrl(i.thumb)) + '" alt="" loading="lazy" decoding="async">').join("");
  const cards = BOZAK_COLLECTIONS.map((c) => {
    const list = items.filter((i) => i.collection === c.key).sort(byDate);
    if (!list.length) return "";
    // the cover stack shows three documents spread across the collection's years
    const picks = list.length > 3 ? [list[0], list[Math.floor(list.length / 2)], list[list.length - 1]] : list;
    return '<a class="bz-shelf" href="' + esc(pageUrl(collectionPath(c.key))) + '"><span class="bz-stack">' + covers(picks) + "</span>" +
      '<span class="bz-shelf-text"><span class="bz-shelf-title">' + esc(c.title) + "</span><span class=\"bz-shelf-about\">" + esc(c.about) + "</span>" +
      '<span class="bz-shelf-meta">' + esc(count(list.length, c.noun)) + (spanOf(list) ? ", " + esc(spanOf(list)) : "") + "</span></span></a>";
  }).join("");
  const driverPics = catalog.transducers.flatMap((f) => f.versions.flatMap((v) => v.pictures)).filter((p) => p.width >= 600);
  const transducerCard = catalog.transducers.length
    ? '<a class="bz-shelf" href="' + esc(pageUrl(TRANSDUCERS_PAGE.file)) + '"><span class="bz-stack">' +
      [0, Math.floor(driverPics.length / 2), driverPics.length - 1].map((n) => driverPics[n]).filter(Boolean)
        .map((p) => '<img src="' + esc(assetUrl(p.thumb || p.file)) + '" alt="" loading="lazy" decoding="async">').join("") + "</span>" +
      '<span class="bz-shelf-text"><span class="bz-shelf-title">' + TRANSDUCERS_PAGE.title + '</span><span class="bz-shelf-about">' + esc(b.transducers_intro) + "</span>" +
      '<span class="bz-shelf-meta">' + count(catalog.transducers.reduce((n, f) => n + f.versions.length, 0), ["version", "versions"]) + "</span></span></a>"
    : "";
  const inner = tabsHtml("home") + '<div class="bz-intro">' + paragraphs(b.intro) + "</div>" +
    '<div class="bz-shelves">' + cards + transducerCard + "</div>";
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
export function renderBozakItem(content, catalog, item) {
  const c = collectionOf(item.collection);
  const list = catalog.items.filter((i) => i.collection === item.collection).sort(byDate);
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
  const download = file ? '<a class="btn" href="' + esc(file) + '" download>Download ' + (item.type === "pdf" ? "PDF" : "picture") + "</a>" : "";
  const pager = '<nav class="bz-pager" aria-label="More ' + esc(c.noun[1]) + '">' +
    (prev ? '<a rel="prev" href="' + esc(pageUrl(itemPath(prev))) + '"><span>Previous</span>' + esc(prev.title) + " (" + esc(dateOf(prev)) + ")</a>" : "<span></span>") +
    (next ? '<a rel="next" href="' + esc(pageUrl(itemPath(next))) + '"><span>Next</span>' + esc(next.title) + " (" + esc(dateOf(next)) + ")</a>" : "<span></span>") + "</nav>";
  const inner = crumbsHtml([[collectionPath(item.collection), c.title], [itemPath(item), item.title]]) + tabsHtml(item.collection) +
    '<article class="bz-item"><header class="bz-head"><p class="bz-kicker">' + esc(c.noun[0]) + " &middot; " + esc(date) + "</p>" +
    "<h1>" + esc(item.title) + "</h1>" + '<p class="bz-meta">' + facts + "</p>" +
    (item.description ? '<div class="bz-description">' + paragraphs(item.description) + "</div>" : "") +
    (download ? '<div class="bz-actions">' + download + "</div>" : "") + "</header>" + body + pager + "</article>";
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

/** The Transducers page: each family of drivers, and each version with its text (Bozak Archive tab) and photos. */
export function renderBozakTransducers(content, catalog) {
  const b = content.bozak;
  const jump = '<nav class="bz-jump" aria-label="Driver families">' + catalog.transducers.map((f) => '<a href="#' + esc(f.key) + '">' + esc(f.title) + "</a>").join("") + "</nav>";
  const families = catalog.transducers.map((f) =>
    '<section class="bz-family" id="' + esc(f.key) + '" aria-labelledby="f-' + esc(f.key) + '"><h2 id="f-' + esc(f.key) + '">' + esc(f.title) + "</h2>" +
    f.versions.map((v) => '<section class="bz-version" id="' + esc(v.key) + '"><h3>' + esc(v.title) + "</h3>" +
      (b.versions[v.key] ? '<div class="bz-description">' + paragraphs(b.versions[v.key]) + "</div>" : "") +
      (v.pictures.length ? photosHtml(v.pictures, v.title, "grid") : "") + "</section>").join("") + "</section>").join("");
  const inner = crumbsHtml([[TRANSDUCERS_PAGE.file, TRANSDUCERS_PAGE.title]]) + tabsHtml(TRANSDUCERS_PAGE.key) +
    '<header class="bz-head"><h1>' + TRANSDUCERS_PAGE.title + "</h1>" + paragraphs(b.transducers_intro) + "</header>" + jump + families;
  const first = catalog.transducers.flatMap((f) => f.versions.flatMap((v) => v.pictures)).find((p) => p.width >= 600);
  return archiveShell(content, {
    title: "Bozak Transducers - " + BOZAK_NAME + " - " + content.site_name,
    description: String(b.transducers_intro || "The drivers Rudy Bozak designed.").split("\n")[0].slice(0, 200),
    inner,
    active: TRANSDUCERS_PAGE.file,
    head: first ? '<link rel="preload" as="image" href="' + esc(assetUrl(first.thumb || first.file)) + '">' : "",
    scripts: '<script src="' + jsUrl("lightbox.js") + '" defer></script>' + ARCHIVE_JS
  });
}

/**
 * The driver families and versions, for the admin's Bozak Archive tab, which shows a text box for each version.
 * The build writes it to site/bozak/transducers.json.
 */
export function transducerIndex(catalogInput) {
  return normalizeCatalog(catalogInput).transducers.map((f) => ({
    key: f.key, title: f.title, versions: f.versions.map((v) => ({ key: v.key, title: v.title, pictures: v.pictures.length }))
  }));
}
export const TRANSDUCER_INDEX_FILE = BOZAK_FOLDER + "/transducers.json";

/** Every archive page, as { "bozak/...html": html }. */
export function renderBozak(content, catalogInput) {
  const catalog = normalizeCatalog(catalogInput);
  const pages = {};
  pages[BOZAK_FOLDER + "/index.html"] = renderBozakHome(content, catalog);
  for (const c of BOZAK_COLLECTIONS) {
    if (!catalog.items.some((i) => i.collection === c.key)) continue;
    pages[collectionPath(c.key)] = renderBozakCollection(content, catalog, c.key);
  }
  for (const item of catalog.items) pages[itemPath(item)] = renderBozakItem(content, catalog, item);
  if (catalog.transducers.length) pages[TRANSDUCERS_PAGE.file] = renderBozakTransducers(content, catalog);
  return pages;
}
