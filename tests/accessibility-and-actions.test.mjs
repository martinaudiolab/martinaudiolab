// Launch fixes: homepage banner buttons, paragraphs in the homepage rows, "Skip to content" on every public page,
// the shop's Inquire button under the price, and the Post Builder asking for alt text.
import fs from "node:fs";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { ROOT, FIXTURES } from "./_root.mjs";
import { builtSite } from "./_built-site.mjs";
import { normalizeContent } from "../shared/site-content.mjs";
import { renderHome, renderRequest, renderAbout, applyGlobals } from "../shared/site-render.mjs";
import { renderShop } from "../shared/shop-render.mjs";
import { applySkipLink } from "../shared/site-nav.mjs";

const read = (p) => fs.readFileSync(ROOT + p, "utf8");
const css = read("site/assets/css/style.css");
const tick = (ms = 60) => new Promise((r) => setTimeout(r, ms));
const content = normalizeContent(JSON.parse(fs.readFileSync(FIXTURES + "/site-content.json", "utf8")));

// ---- 1. homepage banner buttons and row paragraphs ------------------------------------------------
{
  const home = new JSDOM(renderHome(content)).window.document;
  const buttons = Array.from(home.querySelectorAll(".hero-text .hero-actions a.hero-btn"));
  assert.deepEqual(buttons.map((a) => [a.textContent, a.getAttribute("href")]), [[content.request.title, "/request"], ["Visit the Shop", "/shop/"]]);
  assert.ok(buttons[0].classList.contains("primary") && !buttons[1].classList.contains("primary"), "the request is the main action");
  assert.ok(home.querySelector(".hero-text h1").compareDocumentPosition(buttons[0]) & 4, "buttons follow the title");
  // other banners (shop, blog) have no buttons
  const shop = renderShop({ shop: { title: "Shop" }, items: [] }, { content })["index.html"];
  assert.ok(!shop.includes("hero-actions"), "the shop banner has no buttons");

  const rows = normalizeContent({ homepage: { categories: [{ label: "Stereo Repair", href: "stereo/index.html", description: "First part.\n\nSecond part.\nSame paragraph." }] } });
  const copy = new JSDOM(renderHome(rows)).window.document.querySelector(".cat-row .cat-copy");
  assert.deepEqual(Array.from(copy.querySelectorAll("p")).map((p) => p.innerHTML), ["First part.", "Second part.<br>Same paragraph."], "a blank line starts a new paragraph");

  assert.match(css, /\.hero-actions\{display:flex;flex-wrap:wrap/);
  assert.match(css, /\.hero-btn\.primary\{background:var\(--accent\)/);
  console.log("ok 1: banner buttons and row paragraphs");
}

// ---- 2. skip link ------------------------------------------------------------------------------------
{
  const check = (html, name) => {
    const d = new JSDOM(html).window.document;
    const link = d.body.firstElementChild;
    assert.ok(link && link.matches('a.skip-link[href="#content"]'), name + ": skip link is first in the body");
    assert.equal(link.textContent, "Skip to content");
    const target = d.getElementById("content");
    assert.ok(target && target.classList.contains("skip-target"), name + ": target exists");
    assert.equal(target.previousElementSibling && target.previousElementSibling.matches("header.site"), true, name + ": target follows the header");
    assert.equal(d.querySelectorAll(".skip-link").length, 1, name + ": one link");
    assert.equal(d.querySelectorAll("#content").length, 1, name + ": one target");
  };
  check(renderHome(content), "home");
  check(renderRequest(content), "request");
  check(renderAbout(content), "about");
  const shopFiles = renderShop(JSON.parse(fs.readFileSync(FIXTURES + "/items.json", "utf8")), { content });
  check(shopFiles["index.html"], "shop");
  check(shopFiles[Object.keys(shopFiles).find((n) => n.endsWith(".html") && n !== "index.html")], "shop item");

  // repeated runs change nothing, and <main> keeps its plain tag (the blog code looks for "<main>")
  const page = '<!DOCTYPE html><html lang="en"><head><title>X - Y</title></head><body class="navbar"><header class="site"><a class="brand" href="/">Y</a><nav></nav></header><main><p>x</p></main></body></html>';
  const once = applyGlobals(page, content, "stereo/post.html");
  check(once, "post");
  assert.equal(applyGlobals(once, content, "stereo/post.html"), once, "idempotent");
  assert.ok(once.includes("<main><p>x</p></main>"), "<main> untouched");
  // the admin, a page without the site header, and a page with <base> (the 404) get none
  assert.ok(!applyGlobals(page, content, "admin/index.html").includes("skip-link"), "not on the admin");
  assert.equal(applySkipLink("<html><body><main></main></body></html>"), "<html><body><main></main></body></html>");
  assert.ok(!applySkipLink(page.replace("<head>", '<head><base href="/">')).includes("skip-link"), "not where #content would leave the page");

  // every page of the built site that has the site header has exactly one
  const site = builtSite();
  const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(dir + "/" + e.name) : e.name.endsWith(".html") ? [dir + "/" + e.name] : []);
  let pages = 0;
  for (const file of walk(site)) {
    if (file.includes("/admin/") || file.endsWith("/404.html")) continue;
    const html = fs.readFileSync(file, "utf8");
    assert.equal((html.match(/class="skip-link"/g) || []).length, 1, file + " has one skip link");
    pages++;
  }
  assert.ok(pages > 10);
  assert.match(css, /\.skip-link\{position:absolute;[^}]*top:-200px/);
  assert.match(css, /\.skip-link:focus\{top:/);
  console.log("ok 2: skip link on " + pages + " built pages");
}

// ---- 3. shop: the Inquire button sits under the price ----------------------------------------------
{
  const items = JSON.parse(fs.readFileSync(FIXTURES + "/items.json", "utf8"));
  const files = renderShop({ shop: { title: "Shop", email: "shop@example.com" }, items: items.items }, { content });
  const name = Object.keys(files).find((n) => n.endsWith(".html") && n !== "index.html");
  const d = new JSDOM(files[name]).window.document;
  const info = d.querySelector(".shop-info");
  const price = info.querySelector(".shop-price");
  const button = info.querySelector('a.btn[href^="mailto:"]');
  const body = info.querySelector(".body");
  assert.ok(button, "Inquire button");
  assert.ok(price.compareDocumentPosition(button) & 4, "after the price");
  assert.ok(button.compareDocumentPosition(body) & 4, "before the description");
  console.log("ok 3: Inquire button under the price");
}

// ---- 4. Post Builder: a new photo asks for alt text, and publishing warns about photos without it ---
{
  let html = read("site/admin/index.html");
  const scripts = ["admin.js", "shop-builder.js", "post-builder.js"];
  for (const s of scripts) html = html.replace('<script src="/admin/' + s + '"></script>', "");
  const seed = JSON.parse(fs.readFileSync(FIXTURES + "/site-content.json", "utf8"));
  const items = JSON.parse(fs.readFileSync(FIXTURES + "/items.json", "utf8"));
  const dom = new JSDOM(html, { url: "https://site.example/admin/#ticket=T", runScripts: "outside-only", pretendToBeVisual: true });
  const w = dom.window;
  const published = [];
  const asked = [];
  let answer = false;
  w.confirm = (message) => { asked.push(message); return answer; };
  w.fetch = async (url, init = {}) => {
    const p = new URL(url).pathname;
    const ok = (v, status = 200) => ({ ok: true, status, json: async () => v });
    if (p === "/api/session") return ok({ session: "S" });
    if (p === "/api/me") return ok({ role: "administrator" });
    if (p === "/api/content") return ok({ content: structuredClone(seed), contentSha: "a".repeat(40), shop: { title: "Shop", intro: "" }, shopSha: "b".repeat(40) });
    if (p === "/api/shop") return ok({ sha: "c".repeat(40), data: structuredClone(items) });
    if (p === "/api/publish") { published.push(JSON.parse(init.body)); return ok({ filename: "p.html", section: "stereo" }, 201); }
    return ok({});
  };
  w.URL.createObjectURL = () => "blob:x"; w.URL.revokeObjectURL = () => {};
  w.HTMLCanvasElement.prototype.getContext = () => ({ fillRect() {}, drawImage() {}, set fillStyle(v) {} });
  w.HTMLCanvasElement.prototype.toDataURL = () => "data:image/jpeg;base64,/9j/AAAA";
  w.Image = function () {
    const o = { naturalWidth: 1200, naturalHeight: 800 };
    let src = "";
    Object.defineProperty(o, "src", { get: () => src, set: (v) => { src = v; setTimeout(() => o.onload && o.onload(), 0); } });
    return o;
  };
  for (const s of scripts) w.eval(read("site/admin/" + s));
  await tick(80);
  const $ = (id) => w.document.getElementById(id);
  const editor = $("post-content");
  w.document.execCommand = (cmd, _ui, value) => { if (cmd === "insertHTML") editor.insertAdjacentHTML("beforeend", value); return true; };
  const png = (n) => new w.File([new Uint8Array(500)], n, { type: "image/png" });
  const choose = async (id, files) => {
    const input = $(id);
    Object.defineProperty(input, "files", { value: files, configurable: true });
    input.dispatchEvent(new w.Event("change", { bubbles: true }));
    await tick(150);
  };

  // a single photo: selected, Alt text box focused, marker gone
  await choose("image-file", [png("amp.png")]);
  const photo = editor.querySelector("img");
  assert.ok(photo && photo.classList.contains("sel"), "the new photo is selected");
  assert.equal($("image-tools").hidden, false, "its tools are shown");
  assert.equal(w.document.activeElement, $("image-alt"), "the Alt text box has the cursor");
  assert.match($("pb-status").textContent, /Alt text/);
  assert.equal(editor.querySelector("[data-new]"), null, "no marker left in the post");

  // a gallery: its first photo is selected, and a note from the insert is kept
  $("gallery-layout").value = "4";
  await choose("gallery-files", ["1", "2", "3", "4", "5"].map((n) => png(n + ".png")));
  const gallery = editor.querySelector("figure[data-gallery]");
  assert.ok(gallery.querySelector("img").classList.contains("sel"), "first gallery photo selected");
  assert.match($("pb-status").textContent, /up to 4 photos[^]*Alt text/);
  assert.equal(editor.querySelector("[data-new]"), null);

  // publishing with photos that have no alt text asks first; Cancel publishes nothing
  $("post-title").value = "Alt test"; $("post-summary").value = "Summary";
  $("pb-publish").disabled = false;
  $("pb-publish").click();
  await tick(150);
  assert.equal(asked.length, 1, "asked once");
  assert.match(asked[0], /^5 photos have no Alt text/);
  assert.equal(published.length, 0, "Cancel stops the publish");
  assert.match($("pb-status").textContent, /Not published/);

  // described photos are not counted, and OK publishes
  photo.alt = "Amplifier after recapping";
  answer = true;
  $("pb-publish").click();
  await tick(250);
  assert.match(asked[1], /^4 photos have no Alt text/);
  assert.equal(published.length, 1, "OK publishes");
  assert.ok(published[0].content.includes('alt="Amplifier after recapping"'), "alt text is sent");

  // every photo described: no question at all
  editor.querySelectorAll("img").forEach((img, i) => { img.alt = "Photo " + i; });
  $("post-title").value = "Alt test two";
  $("pb-publish").click();
  await tick(250);
  assert.equal(asked.length, 2, "not asked when every photo has alt text");
  assert.equal(published.length, 2);
  console.log("ok 4: Post Builder asks for alt text");
}
