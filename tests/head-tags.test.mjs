// The canonical link and share tags (shared/site-head.mjs): what each page gets, where the picture comes from, and
// that every page of the built site has them with its own address.
import { ROOT, ROOT_URL } from "./_root.mjs";
import { builtSite } from "./_built-site.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const { applyHeadTags } = await import(ROOT_URL + "shared/site-head.mjs");
const { PUBLIC_SITE_URL } = await import(ROOT_URL + "shared/site-urls.mjs");
const { normalizeContent } = await import(ROOT_URL + "shared/site-content.mjs");
const { articleHtml } = await import(ROOT_URL + "publisher/src/posts.js");
const content = normalizeContent(JSON.parse(fs.readFileSync(path.join(ROOT, "site-data/site-content.json"), "utf8")));

const page = (head, body) => '<!DOCTYPE html>\n<html lang="en"><head><meta charset="utf-8"><title>' + (head.title || "Page - Site") +
  '</title><meta name="description" content="' + (head.description || "") + '">' + (head.extra || "") + "</head><body>" + (body || "") + "</body></html>\n";
const tag = (html, attr, name) => {
  const m = html.match(new RegExp("<meta " + attr + '="' + name + '" content="([^"]*)">'));
  return m ? m[1] : null;
};
const canonical = (html) => (html.match(/<link rel="canonical" href="([^"]*)">/) || [])[1] || null;

// ---- 1. addresses, types and text ----------------------------------------------------------------------------------
{
  assert.equal(PUBLIC_SITE_URL, "https://martinaudiolab.com");
  const cases = [["index.html", "/"], ["about.html", "/about"], ["shop/index.html", "/shop/"], ["shop/zenith-6d221.html", "/shop/zenith-6d221"],
    ["stereo/index.html", "/stereo/"], ["stereo/my-amp.html", "/stereo/my-amp"], ["blog/index.html", "/blog/"]];
  for (const [rel, address] of cases) {
    const out = applyHeadTags(page({}), rel, content);
    assert.equal(canonical(out), PUBLIC_SITE_URL + address, rel);
    assert.equal(tag(out, "property", "og:url"), PUBLIC_SITE_URL + address, rel);
  }
  assert.equal(tag(applyHeadTags(page({}), "stereo/my-amp.html", content), "property", "og:type"), "article", "a post is an article");
  assert.equal(tag(applyHeadTags(page({}), "stereo/index.html", content), "property", "og:type"), "website", "a section page is not");

  const out = applyHeadTags(page({ title: "Tom &amp; Jerry&#39;s &quot;Amp&quot; - Site", description: "Caps &amp; tubes" }), "about.html", content);
  assert.equal(tag(out, "property", "og:title"), "Tom &amp; Jerry&#39;s &quot;Amp&quot; - Site", "escaped once, not twice");
  assert.equal(tag(out, "property", "og:description"), "Caps &amp; tubes");
  assert.equal(tag(out, "property", "og:site_name"), content.site_name.replace(/&/g, "&amp;"));
  assert.equal(tag(applyHeadTags(page({ description: "" }), "about.html", content), "property", "og:description"), null, "no empty description tag");
  console.log("ok 1: canonical address, type and text for each kind of page");
}

// ---- 2. the picture --------------------------------------------------------------------------------------------------
{
  const image = (html) => tag(applyHeadTags(html, "about.html", content), "property", "og:image");
  assert.equal(image(page({ extra: '<link rel="preload" as="image" href="/images/site/a.jpg" fetchpriority="high">' }, '<img src="/images/b.jpg">')),
    PUBLIC_SITE_URL + "/images/site/a.jpg", "the preloaded banner picture first");
  assert.equal(image(page({}, '<img class="hero-slide" data-src="/images/later.jpg"><img loading="lazy" src="/images/posts/x/1.jpg?v=1&amp;w=2" alt="">')),
    PUBLIC_SITE_URL + "/images/posts/x/1.jpg?v=1&amp;w=2", "then the first picture that loads with the page (data-src skipped)");
  assert.equal(image(page({}, '<img src="https://cdn.example.test/p.jpg">')), "https://cdn.example.test/p.jpg", "an https picture is used as it is");
  const slide = content.homepage.hero.slides[0];
  assert.equal(image(page({}, "<p>No pictures</p>")), slide ? PUBLIC_SITE_URL + "/" + slide.image.replace(/^\//, "") : null, "else the homepage banner");
  const none = applyHeadTags(page({}, ""), "about.html", { site_name: "S", homepage: { hero: { slides: [] } } });
  assert.equal(tag(none, "property", "og:image"), null);
  assert.equal(tag(none, "name", "twitter:card"), "summary", "the small card when there is no picture");
  assert.equal(tag(applyHeadTags(page({}, '<img src="/images/a.jpg">'), "about.html", content), "name", "twitter:card"), "summary_large_image");
  console.log("ok 2: share picture: preload, then first picture, then the homepage banner");
}

// ---- 3. safe to run again; none on the admin or the 404 page --------------------------------------------------------
{
  const once = applyHeadTags(page({ title: "A - Site" }, '<img src="/images/a.jpg">'), "about.html", content);
  assert.equal(applyHeadTags(once, "about.html", content), once, "idempotent");
  assert.equal((once.match(/<!--meta-->/g) || []).length, 1);
  const retitled = applyHeadTags(once.replace("<title>A - Site</title>", "<title>B - Site</title>"), "about.html", content);
  assert.equal(tag(retitled, "property", "og:title"), "B - Site", "the block follows a new title");
  assert.equal((retitled.match(/rel="canonical"/g) || []).length, 1);
  assert.equal(applyHeadTags(page({}), "admin/index.html", content), page({}), "admin: nothing");
  assert.ok(!applyHeadTags(page({ extra: '<base href="/">' }), "404.html", content).includes("canonical"), "404: nothing");
  assert.ok(!applyHeadTags(once.replace("<head>", '<head><base href="/">'), "404.html", content).includes("<!--meta-->"), "an old block is removed");
  console.log("ok 3: idempotent, follows changes, none on admin or 404");
}

// ---- 4. the built site: every public page has its own canonical address and a picture that exists ------------------
{
  const site = builtSite();
  const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(path.join(dir, e.name)) : e.name.endsWith(".html") ? [path.join(dir, e.name)] : []);
  let checked = 0;
  for (const file of walk(site)) {
    const rel = path.relative(site, file).split(path.sep).join("/");
    const html = fs.readFileSync(file, "utf8");
    if (rel.startsWith("admin/") || rel === "404.html") {
      assert.ok(!html.includes('rel="canonical"'), rel + " has no canonical link");
      continue;
    }
    assert.equal((html.match(/rel="canonical"/g) || []).length, 1, rel + ": one canonical link");
    const want = PUBLIC_SITE_URL + "/" + rel.replace(/(^|\/)index\.html$/, "$1").replace(/\.html$/, "");
    assert.equal(canonical(html), want, rel);
    const img = tag(html, "property", "og:image");
    assert.ok(img, rel + " has a share picture");
    if (img.startsWith(PUBLIC_SITE_URL + "/")) {
      const local = decodeURIComponent(img.slice(PUBLIC_SITE_URL.length + 1).split("?")[0]);
      // the Bozak archive's documents are not copied into the built site (_built-site.mjs): look in the repository's
      const where = local.startsWith("bozak/files/") ? path.join(ROOT, "site") : site;
      assert.ok(fs.existsSync(path.join(where, local)), rel + ": " + local + " exists");
    }
    assert.ok(html.indexOf("<!--meta-->") < html.indexOf("</head>"), rel + ": tags in the head");
    checked++;
  }
  assert.ok(checked >= 8, "checked " + checked + " pages");
  console.log("ok 4: " + checked + " built pages have their own canonical address and share picture");
}

// ---- 5. a post as the publisher writes it gets its tags from the build ----------------------------------------------
{
  const post = articleHtml({ title: "Recapping a 2270", summary: "New caps", date: "2026-10-09", category: "stereo" },
    { folder: "stereo", name: "Stereo Repair" }, '<p>Work</p><img src="/images/posts/stereo/recap/1.jpg" alt="Board">', content);
  const { applyGlobals } = await import(ROOT_URL + "shared/site-render.mjs");
  const out = applyGlobals(post, content, "stereo/recapping-a-2270.html");
  assert.equal(canonical(out), PUBLIC_SITE_URL + "/stereo/recapping-a-2270");
  assert.equal(tag(out, "property", "og:type"), "article");
  assert.equal(tag(out, "property", "og:title"), "Recapping a 2270 - " + content.site_name.replace(/&/g, "&amp;"));
  assert.equal(tag(out, "property", "og:image"), PUBLIC_SITE_URL + "/images/posts/stereo/recap/1.jpg");
  console.log("ok 5: published posts get an article card with their photo");
}
