// The Bozak archive (/bozak/): the catalog's checks, the pages built from it (the Crossovers page among them), the
// archive's text in the site content and the admin's Bozak Archive tab, the built site (footer link, sitemap, the
// lists for the admin, redirects), the security policy that lets the reader decode scans, and the collection filters.
import { ROOT, ROOT_URL, FIXTURES } from "./_root.mjs";
import { builtSite } from "./_built-site.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { JSDOM } from "jsdom";

const bz = await import(ROOT_URL + "shared/bozak.mjs");
const { normalizeContent } = await import(ROOT_URL + "shared/site-content.mjs");
const catalog = JSON.parse(fs.readFileSync(ROOT + "site-data/bozak.json", "utf8"));
const content = normalizeContent({});
// a crossover document has a page of its own; the Crossovers page shows its pictures and photo sets
const hasPage = (i) => i.collection !== "crossovers" || i.type === "pdf";
const crossoverItems = catalog.items.filter((i) => i.collection === "crossovers");
// taken out of the archive on purpose (scripts/import-bozak.py, REMOVED)
const REMOVED = ["Damping Debate", "Goldwood GT-322", "Original Single and Bi-amp Terminals", "Round Bozak Cabinet", "Bozak Multiple Terminals", "Single and Bi-amp Terminals, 1978", "Damn Nonsense", "B-301A Tempo Crossover",
  "A Bozak and McIntosh System", "B-4000 Crossover Circuit", "Bi-Amp Switching", "Bi-amped B-410 and B-4000 Hookup", "Bi-amping the B-4000",
  "Bi-amping the N-106B", "Convertible Bi-amp and Single Wiring Diagram", "Convertible N-107T", "Grill Cloth Replacement",
  "Horizontal 2-Way Bi-amping", "McIntosh MC7200",
  // and from the Crossovers page
  "Original Bi-amp Terminals", "Passive Bi-amp Configuration", "Passive Crossovers Made Easy", "Symphony crossover network", "N-104 and N-107 Crossover Refresh"];

// ---- 1. the catalog: what the import wrote is whole, and a bad hand edit costs one entry, never a page ---------------
{
  const clean = bz.normalizeCatalog(catalog);
  assert.equal(clean.items.length, catalog.items.length, "every imported entry passes the checks");
  const onDisk = (rel) => fs.existsSync(path.join(ROOT, "site", rel));
  for (const item of clean.items) {
    assert.ok(onDisk(item.thumb), item.slug + ": cover " + item.thumb);
    if (item.file) assert.ok(onDisk(item.file), item.slug + ": " + item.file);
    for (const p of item.pictures || []) assert.ok(onDisk(p.file) && onDisk(p.thumb), item.slug + ": " + p.file);
    // Workers static assets serve files up to 25 MiB
    if (item.file) assert.ok(fs.statSync(path.join(ROOT, "site", item.file)).size < 25 * 1048576, item.file + " is under 25 MiB");
  }
  for (const f of clean.drivers) for (const v of f.versions) for (const p of v.pictures) assert.ok(onDisk(p.file) && onDisk(p.thumb), v.key + ": " + p.file);
  assert.ok(clean.drivers.length >= 3, "driver families");
  assert.ok(clean.crossovers.length >= 1 && crossoverItems.length >= 10, "crossover models and their entries");
  for (const title of REMOVED) assert.ok(!catalog.items.some((i) => i.title.includes(title)), title + " is out of the archive");
  assert.ok(!catalog.items.some((i) => i.collection === "library" && /crossover|^N-1/i.test(i.title)), "no crossover entries left in the library");

  const good = { collection: "brochures", slug: "1960-test", type: "pdf", title: "Test", year: 1960, decade: "1960s", file: "bozak/files/brochures/1960-test.pdf", thumb: "images/bozak/brochures/1960-test.jpg", pages: 4 };
  const bad = [
    Object.assign({}, good, { slug: "Bad Slug" }),
    Object.assign({}, good, { slug: "x2", collection: "nowhere" }),
    Object.assign({}, good, { slug: "x3", file: "../../etc/passwd" }),
    Object.assign({}, good, { slug: "x4", file: "https://example.com/a.pdf" }),
    Object.assign({}, good, { slug: "x5", type: "pdf", file: "bozak/files/brochures/x5.jpg" }),
    Object.assign({}, good, { slug: "x6", type: "image", file: "bozak/files/brochures/x6.pdf" }),
    Object.assign({}, good, { slug: "x7", type: "video" }),
    Object.assign({}, good, { slug: "x8", thumb: "javascript:alert(1)" }),
    Object.assign({}, good, { slug: "x9", type: "gallery", pictures: [] }),
    Object.assign({}, good),                       // the same address twice
    "not an object", null
  ];
  const out = bz.normalizeCatalog({ items: [good].concat(bad) });
  assert.deepEqual(out.items.map((i) => i.slug), ["1960-test"], "only the good entry is kept");
  assert.equal(out.items[0].decade, "1960s");
  assert.equal(bz.normalizeCatalog({ items: [Object.assign({}, good, { decade: "2090s", year: 3000 })] }).items[0].decade, "undated");
  assert.deepEqual(bz.normalizeCatalog(null), { items: [], drivers: [], crossovers: [] });
  // a crossover entry is kept only under models the catalog lists
  const fams = [{ key: "networks", title: "Networks", models: [{ key: "n-101", title: "N-101" }] }];
  const xo = Object.assign({}, good, { collection: "crossovers", slug: "x", file: "bozak/files/crossovers/x.pdf", thumb: "images/bozak/crossovers/x.jpg" });
  const kept = bz.normalizeCatalog({ crossovers: fams, items: [
    Object.assign({}, xo, { models: ["n-101", "n-999", "n-101"] }), Object.assign({}, xo, { slug: "y", models: ["n-999"] }), Object.assign({}, xo, { slug: "z" })] });
  assert.deepEqual(kept.items.map((i) => [i.slug, i.models]), [["x", ["n-101"]]]);
  console.log("ok 1: catalog entries are whole on disk, and bad entries are dropped one by one");
}

// ---- 2. the pages ---------------------------------------------------------------------------------------------
{
  const pages = bz.renderBozak(content, catalog);
  const keys = Object.keys(pages);
  const collections = bz.BOZAK_COLLECTIONS.filter((c) => catalog.items.some((i) => i.collection === c.key));
  assert.equal(keys.length, 1 + collections.length + catalog.items.filter(hasPage).length + 2, "home, collections, a page per document, Crossovers, Drivers");
  assert.ok(keys.includes("bozak/index.html") && keys.includes("bozak/drivers.html") && keys.includes("bozak/brochures/index.html") && keys.includes("bozak/crossovers/index.html"));
  for (const item of crossoverItems) assert.equal(keys.includes("bozak/crossovers/" + item.slug + ".html"), item.type === "pdf", item.slug);
  // the menu: Crossovers and Drivers right after Brochures; the home page's cards in the same order
  const tabs = [...pages["bozak/library/index.html"].match(/<div class="blog-sections bz-tabs"[\s\S]*?<\/div>/)[0].matchAll(/>([^<]+)<\/a>/g)].map((m) => m[1]);
  assert.deepEqual(tabs, ["Archive", "Brochures", "Crossovers", "Drivers", "Price Lists", "Interviews", "Manuals", "Technical Library"]);
  const shelves = [...pages["bozak/index.html"].matchAll(/<span class="bz-shelf-title">([^<]+)</g)].map((m) => m[1]);
  assert.deepEqual(shelves, ["Brochures", "Crossovers", "Drivers", "Price Lists", "Rudy Bozak: Interviews &amp; Articles", "Operating Manuals &amp; Schematics", "Technical Library"]);
  for (const [rel, html] of Object.entries(pages)) for (const title of REMOVED) assert.ok(!html.includes(title), rel + " does not name " + title);
  for (const [rel, html] of Object.entries(pages)) {
    assert.match(html, /<div class="blog-sections bz-tabs" role="navigation" aria-label="Bozak Archive">/, rel + ": archive menu");
    assert.equal((html.match(/aria-current="page"/g) || []).length, rel === "bozak/index.html" ? 1 : 2, rel + ": its menu button and breadcrumb are marked");
    assert.match(html, /<script src="\/assets\/js\/bozak-archive\.js" defer><\/script>/, rel);
    assert.match(html, /<h1>|class="hero/, rel + ": a heading");
  }

  // a collection: decades in order, one card per document, filters for JavaScript only
  const brochures = pages["bozak/brochures/index.html"];
  const decades = [...brochures.matchAll(/<section class="bz-decade" data-decade="([^"]+)"/g)].map((m) => m[1]);
  const order = bz.DECADES.map((d) => d[0]);
  assert.deepEqual(decades, [...decades].sort((a, b) => order.indexOf(a) - order.indexOf(b)), "decades oldest first");
  assert.equal((brochures.match(/class="bz-card"/g) || []).length, catalog.items.filter((i) => i.collection === "brochures").length);
  assert.match(brochures, /<div class="bz-filters" hidden>/);
  const library = pages["bozak/library/index.html"];
  assert.match(library, /data-topic="Patents"/, "the library filters by topic");
  assert.doesNotMatch(library, /data-topic="Crossovers"/, "the crossovers have a page of their own");

  // a PDF: the reader, with its cover linking to the file when JavaScript is off; prev/next within the collection
  const pdf = catalog.items.find((i) => i.type === "pdf" && i.collection === "brochures");
  const page = pages["bozak/brochures/" + pdf.slug + ".html"];
  assert.match(page, new RegExp('<div class="bz-viewer" data-pdf="/' + pdf.file.replace(/[.]/g, "\\.") + '" data-pages="' + pdf.pages + '"'));
  assert.match(page, /<a class="bz-fallback" href="\/bozak\/files\/[^"]+\.pdf"><img src="\/images\/bozak\//);
  assert.match(page, /<script type="module" src="\/assets\/js\/bozak-viewer\.js"><\/script>/);
  assert.match(page, /<link rel="preload" as="image" href="\/images\/bozak\/brochures\//, "the cover is the share picture");
  assert.match(page, /<nav class="bz-pager"/);
  // a photo set: every picture whole, opening enlarged
  const gallery = catalog.items.find((i) => i.type === "gallery" && hasPage(i));
  const gpage = pages["bozak/" + gallery.collection + "/" + gallery.slug + ".html"];
  assert.equal((gpage.match(/<img [^>]*data-full=/g) || []).length, gallery.pictures.length);
  assert.match(gpage, /<figure class="bz-photos bz-column" data-gallery>/);
  assert.doesNotMatch(gpage, /bozak-viewer\.js/);

  // text is escaped
  const evil = bz.renderBozak(content, { items: [{ collection: "brochures", slug: "x", type: "pdf", title: '<script>alert("x")</script>', file: "bozak/files/brochures/x.pdf", thumb: "images/bozak/brochures/x.jpg", pages: 1, description: "<b>bold</b>" }] });
  assert.doesNotMatch(evil["bozak/brochures/x.html"], /<script>alert/);
  assert.match(evil["bozak/brochures/x.html"], /&lt;b&gt;bold&lt;\/b&gt;/);
  // the Crossovers page: a section per model, its documents as cards to their pages, its pictures opening enlarged
  const xpage = pages["bozak/crossovers/index.html"];
  const models = catalog.crossovers.flatMap((f) => f.models);
  for (const m of models) assert.match(xpage, new RegExp('<section class="bz-version" id="' + m.key + '"><h3>' + m.title + "</h3>"), m.key);
  assert.deepEqual([...xpage.matchAll(/<nav class="bz-jump"[\s\S]*?<\/nav>/g)][0][0].match(/href="#[^"]+"/g).length, models.length, "a jump link per model");
  const docs = crossoverItems.filter((i) => i.type === "pdf");
  const cardsShown = docs.reduce((n, d) => n + d.models.length, 0);
  assert.equal((xpage.match(/class="bz-card"/g) || []).length, cardsShown, "a card for each document under each of its models");
  for (const d of docs) assert.ok(xpage.includes('href="/bozak/crossovers/' + d.slug + '"'), d.slug);
  const pics = crossoverItems.filter((i) => i.type !== "pdf").reduce((n, i) => n + i.models.length * (i.type === "image" ? 1 : i.pictures.length), 0);
  assert.equal((xpage.match(/<img [^>]*data-full=/g) || []).length, pics, "every picture, under each of its models");
  assert.match(xpage, /alt="N-104T Symphony Layout"/, "a picture is named for what it shows");
  // a crossover document: its models, back to the Crossovers page, and prev/next among the crossover documents only
  const refresh = pages["bozak/crossovers/n-10102-crossover.html"];
  assert.match(refresh, /<p class="bz-kicker">Crossovers &middot; N-10102<\/p>/);
  assert.match(refresh, /<a href="\/bozak\/crossovers\/">Crossovers<\/a>/);
  for (const m of refresh.match(/<nav class="bz-pager"[\s\S]*?<\/nav>/)[0].matchAll(/href="([^"]+)"/g)) assert.match(m[1], /^\/bozak\/crossovers\/[a-z0-9-]+$/);
  assert.ok(Object.keys(pages).filter((k) => k.startsWith("bozak/crossovers/") && k !== "bozak/crossovers/index.html").every((k) => /class="on" aria-current="page">Crossovers</.test(pages[k])), "the menu marks Crossovers");

  // an empty catalog still makes the home page, and no collection, Crossovers or Drivers page
  assert.deepEqual(Object.keys(bz.renderBozak(content, {})), ["bozak/index.html"]);
  console.log("ok 2: home, collection, document, Crossovers and Drivers pages");
}

// ---- 3. the archive's text: defaults, the admin's versions, and the Drivers page -----------------------------
{
  assert.equal(content.bozak.title, "The Bozak Archive");
  assert.match(content.bozak.intro, /Yahoo Groups/);
  assert.deepEqual(content.bozak.versions, {});
  assert.deepEqual(content.bozak.crossovers, {});
  assert.match(content.bozak.crossovers_intro, /crossover networks/);
  const edited = normalizeContent({ bozak: { title: "  Bozak  ", intro: "", versions: { "b-200x": "First tweeter.\n\nSecond paragraph.", "Bad Key": "x", "b-209": "   ", "b-450": 5 },
    crossovers: { "n-104": "The N-104.", "N 104": "x", "n-105": "" } } });
  assert.deepEqual(edited.bozak.crossovers, { "n-104": "The N-104." }, "the same rules for the crossover texts");
  assert.match(bz.renderBozakCrossovers(edited, bz.normalizeCatalog(catalog)), /<section class="bz-version" id="n-104"><h3>N-104<\/h3><div class="bz-description"><p>The N-104\.<\/p><\/div>/);
  assert.equal(edited.bozak.title, "Bozak");
  assert.equal(edited.bozak.intro, "", "an emptied introduction stays empty");
  assert.deepEqual(Object.keys(edited.bozak.versions), ["b-200x"], "only real version keys with text are kept");
  const html = bz.renderBozakDrivers(edited, bz.normalizeCatalog(catalog));
  assert.match(html, /<section class="bz-version" id="b-200x"><h3>B-200X<\/h3><div class="bz-description"><p>First tweeter\.<\/p><p>Second paragraph\.<\/p><\/div>/);
  for (const f of catalog.drivers) for (const v of f.versions) assert.match(html, new RegExp('id="' + v.key + '"'), v.key);
  console.log("ok 3: archive text defaults, driver and crossover texts");
}

// ---- 4. the built site ----------------------------------------------------------------------------------------
{
  const site = builtSite();
  const sitemap = fs.readFileSync(path.join(site, "sitemap.xml"), "utf8");
  assert.match(sitemap, /<loc>https:\/\/martinaudiolab\.com\/bozak\/<\/loc>/);
  assert.match(sitemap, /<loc>https:\/\/martinaudiolab\.com\/bozak\/drivers<\/loc>/);
  assert.match(sitemap, /<loc>https:\/\/martinaudiolab\.com\/bozak\/crossovers\/<\/loc>/);
  assert.doesNotMatch(sitemap, /bozak\/library\/(n-1|1967-damping)/, "moved and removed entries leave the sitemap");
  const item = catalog.items[0];
  assert.ok(sitemap.includes("<loc>https://martinaudiolab.com/bozak/" + item.collection + "/" + item.slug + "</loc>"));
  for (const rel of ["index.html", "about.html", "shop/index.html", "bozak/index.html", "bozak/library/index.html"]) {
    assert.match(fs.readFileSync(path.join(site, rel), "utf8"), /<span class="foot-links"><a href="\/bozak\/">Bozak Archive<\/a>/, rel + ": footer link");
  }
  // the top menu does not list the archive
  assert.doesNotMatch(fs.readFileSync(path.join(site, "index.html"), "utf8").match(/<nav[\s\S]*?<\/nav>/)[0], /\/bozak\//);
  const index = JSON.parse(fs.readFileSync(path.join(site, "bozak/drivers.json"), "utf8"));
  assert.deepEqual(index, bz.driverIndex(catalog));
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(site, "bozak/crossovers.json"), "utf8")), bz.crossoverIndex(catalog));
  // the crossover entries were first published in the Technical Library; the removed ones are not sent anywhere
  const redirects = fs.readFileSync(ROOT + "site/_redirects", "utf8");
  assert.doesNotMatch(redirects, /symphony-crossover-network|bi-amp-terminals|passive-/);
  for (const item of crossoverItems) {
    assert.match(redirects, new RegExp("^/bozak/library/" + item.slug + " /bozak/crossovers/" + (item.type === "pdf" ? item.slug : "") + " 301$", "m"), item.slug);
    assert.ok(!fs.existsSync(path.join(site, "bozak/library/" + item.slug + ".html")), item.slug + ": the old page is gone");
  }
  // the page was first published as /bozak/transducers
  assert.match(fs.readFileSync(ROOT + "site/_redirects", "utf8"), /^\/bozak\/transducers \/bozak\/drivers 301$/m);
  assert.ok(!fs.existsSync(path.join(site, "bozak/transducers.html")) && !fs.existsSync(path.join(site, "bozak/transducers.json")), "the old page is gone");
  console.log("ok 4: footer link on every page, sitemap, driver and crossover lists for the admin, redirects");
}

// ---- 5. the security policy: the reader's WebAssembly decoders run on the archive only ---------------------------
{
  const headers = fs.readFileSync(ROOT + "site/_headers", "utf8");
  const block = (pattern) => {
    const at = headers.indexOf("\n" + pattern + "\n");
    assert.ok(at >= 0, pattern + " block");
    return headers.slice(at + 1).split(/\n\s*\n/)[0];
  };
  for (const pattern of ["/bozak/*", "/assets/vendor/pdfjs/*"]) {
    const b = block(pattern);
    assert.match(b, /! Content-Security-Policy/, pattern + " replaces the global policy");
    assert.match(b, /script-src 'self' 'wasm-unsafe-eval'/, pattern);
    assert.match(b, /worker-src 'self'/, pattern);
    assert.doesNotMatch(b, /'unsafe-eval'|'unsafe-inline' https:|script-src[^;]*'unsafe-inline'/, pattern + ": no eval, no inline scripts");
  }
  assert.doesNotMatch(block("/*"), /wasm-unsafe-eval/, "the rest of the site does not get it");
  // the vendored reader is all there
  for (const f of ["pdf.min.mjs", "pdf.worker.min.mjs", "wasm/openjpeg.wasm", "wasm/jbig2.wasm", "LICENSE"]) assert.ok(fs.existsSync(ROOT + "site/assets/vendor/pdfjs/" + f), f);
  console.log("ok 5: security policy and vendored PDF.js");
}

// ---- 6. the collection filters --------------------------------------------------------------------------------
{
  const html = bz.renderBozak(content, catalog)["bozak/library/index.html"];
  const dom = new JSDOM(html, { url: "https://site.example/bozak/library/#1960s", runScripts: "outside-only" });
  const w = dom.window;
  w.eval(fs.readFileSync(ROOT + "site/assets/js/bozak-archive.js", "utf8"));
  const doc = w.document;
  const shown = () => [...doc.querySelectorAll(".bz-card")].filter((c) => !c.hidden);
  const lib = catalog.items.filter((i) => i.collection === "library");
  assert.equal(doc.querySelector(".bz-filters").hidden, false, "the filters show with JavaScript");
  assert.equal(shown().length, lib.filter((i) => i.decade === "1960s").length, "the address picks the decade");
  assert.ok([...doc.querySelectorAll(".bz-decade")].filter((s) => !s.hidden).every((s) => s.dataset.decade === "1960s"));
  doc.querySelector('[data-decade="all"]').click();
  assert.equal(shown().length, lib.length);
  doc.querySelector('[data-topic="Patents"]').click();
  assert.equal(shown().length, lib.filter((i) => i.topic === "Patents").length);
  assert.equal(doc.querySelector('[data-topic="Patents"]').getAttribute("aria-pressed"), "true");
  doc.querySelector('[data-topic="all"]').click();
  const search = doc.querySelector(".bz-search input");
  search.value = "b-400";
  search.dispatchEvent(new w.Event("input"));
  assert.ok(shown().length > 0 && shown().every((c) => /b-400/.test(c.dataset.search)), "typing B-400 finds the B-400 and B-4000 plans");
  assert.match(doc.querySelector('.bz-decade:not([hidden]) .bz-decade-count').textContent, /^\d+ of \d+ documents?$/);
  search.value = "zzzz";
  search.dispatchEvent(new w.Event("input"));
  assert.equal(shown().length, 0);
  assert.equal(doc.querySelector(".bz-none").hidden, false, "says when nothing matches");
  console.log("ok 6: filters by decade, topic and text");
}

// ---- 7. the admin's Bozak Archive tab ---------------------------------------------------------------------------
{
  const html = fs.readFileSync(ROOT + "site/admin/index.html", "utf8").replace('<script src="/admin/admin.js"></script>', "");
  const seed = JSON.parse(fs.readFileSync(FIXTURES + "/site-content.json", "utf8"));
  const dom = new JSDOM(html, { url: "https://site.example/admin#ticket=T", runScripts: "outside-only", pretendToBeVisual: true });
  const w = dom.window;
  const calls = [];
  w.fetch = async (url, init = {}) => {
    const p = new URL(url, "https://site.example").pathname;
    const body = init.body ? JSON.parse(init.body) : null;
    calls.push({ path: p, body });
    const ok = (v) => ({ ok: true, status: 200, json: async () => v });
    if (p === "/api/session") return ok({ session: "S" });
    if (p === "/api/me") return ok({ role: "administrator" });
    if (p === "/api/content") return ok({ content: Object.assign(structuredClone(seed), { bozak: structuredClone(normalizeContent(seed).bozak) }), contentSha: "a".repeat(40), shop: { title: "Shop", intro: "" }, shopSha: "b".repeat(40) });
    if (p === "/bozak/drivers.json") return ok(bz.driverIndex(catalog));
    if (p === "/bozak/crossovers.json") return ok(bz.crossoverIndex(catalog));
    if (p === "/api/content/publish") return ok({ contentSha: "c".repeat(40), shopSha: "d".repeat(40), content: body.content, shop: body.shop });
    throw new Error("unexpected " + p);
  };
  w.eval(fs.readFileSync(ROOT + "site/admin/admin.js", "utf8"));
  const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
  await tick(80);
  const $ = (id) => w.document.getElementById(id);
  assert.equal($("bz-title").value, "The Bozak Archive");
  const versions = bz.driverIndex(catalog).flatMap((f) => f.versions);
  assert.equal($("bozak-versions").querySelectorAll("textarea").length, versions.length, "a text box per driver version");
  const box = $("bz-v-" + versions[1].key);
  assert.match(w.document.querySelector('label[for="bz-v-' + versions[1].key + '"]').textContent, /\(\d+ photos?\)/);
  box.value = "Its history.";
  box.dispatchEvent(new w.Event("input", { bubbles: true }));
  assert.equal($("save").disabled, false);
  $("save").click();
  await tick(60);
  const pub = calls.find((c) => c.path === "/api/content/publish");
  assert.ok(pub, "saved");
  assert.equal(pub.body.content.bozak.versions[versions[1].key], "Its history.");
  // the boxes are drawn again from what the save returned; emptying one removes its text
  const again = $("bz-v-" + versions[1].key);
  assert.notEqual(again, box);
  assert.equal(again.value, "Its history.");
  again.value = "  ";
  again.dispatchEvent(new w.Event("input", { bubbles: true }));
  $("save").click();
  await tick(60);
  const pub2 = calls.filter((c) => c.path === "/api/content/publish")[1];
  assert.equal(versions[1].key in pub2.body.content.bozak.versions, false);

  // the crossover models: a box each, labelled with what the model has
  const models = bz.crossoverIndex(catalog).flatMap((f) => f.models);
  assert.equal($("bozak-models").querySelectorAll("textarea").length, models.length, "a text box per crossover model");
  assert.match(w.document.querySelector('label[for="bz-x-n-106"]').textContent, /^N-106 \(1 document, \d+ photos\)$/);
  $("bz-crossovers-intro").value = "Crossovers.";
  $("bz-crossovers-intro").dispatchEvent(new w.Event("input", { bubbles: true }));
  $("bz-x-n-104").value = "The N-104.";
  $("bz-x-n-104").dispatchEvent(new w.Event("input", { bubbles: true }));
  $("save").click();
  await tick(60);
  const pub3 = calls.filter((c) => c.path === "/api/content/publish")[2];
  assert.equal(pub3.body.content.bozak.crossovers["n-104"], "The N-104.");
  assert.equal(pub3.body.content.bozak.crossovers_intro, "Crossovers.");
  assert.equal(normalizeContent(pub3.body.content).bozak.crossovers["n-104"], "The N-104.", "the publisher keeps it");
  console.log("ok 7: admin Bozak Archive tab edits the driver and crossover texts");
}

// ---- the documents' text (scripts/ocr-bozak.py) under each PDF, escaped and folded ------------------------
{
  const html = bz.documentTextHtml("=== Page 1 ===\nBOZAK <B-4000>\nSymphony No. 1\n\n=== Page 2 ===\n\n=== Page 3 ===\nPrice $1.00");
  assert.match(html, /^<details class="bz-text"><summary>Text of this document<\/summary>/);
  assert.ok(html.includes("BOZAK &lt;B-4000&gt;<br>Symphony No. 1"), "text escaped, lines kept");
  assert.ok(html.includes("<h2>Page 1</h2>") && html.includes("<h2>Page 3</h2>") && !html.includes("<h2>Page 2</h2>"), "empty pages left out");
  assert.equal(bz.documentTextHtml(""), "", "no text, no section");
  console.log("ok: document text");
}
