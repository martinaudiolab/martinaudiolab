// The Pages tab's pages (How it works, Privacy policy), the links to them in the footer and on the request form,
// and a shop listing's PayPal link (Buy with PayPal).
import { ROOT, ROOT_URL } from "./_root.mjs";
import { builtSite } from "./_built-site.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const { normalizeContent } = await import(ROOT_URL + "shared/site-content.mjs");
const { renderInfoPage, renderRequest } = await import(ROOT_URL + "shared/site-render.mjs");
const { footerHtml } = await import(ROOT_URL + "shared/site-footer.mjs");
const { DEFAULT_PAGES, INFO_PAGES } = await import(ROOT_URL + "shared/site-pages.mjs");
const { isPaypalLink, normalizeShop, renderShop, validateShop } = await import(ROOT_URL + "shared/shop-render.mjs");

// ---- 1. content: starting text, saved text, limits -----------------------------------------------------------------
{
  assert.deepEqual(INFO_PAGES.map((p) => p.file), ["how-it-works.html", "privacy.html"]);
  const fresh = normalizeContent({});
  assert.deepEqual(fresh.pages.how_it_works, DEFAULT_PAGES.how_it_works, "a page never saved gets its starting text");
  assert.deepEqual(fresh.pages.privacy, DEFAULT_PAGES.privacy);
  // a saved page keeps what was saved, an emptied intro and section list included
  const saved = normalizeContent({ pages: { privacy: { title: "  Privacy  ", intro: "", sections: [], extra: "dropped" }, how_it_works: {
    title: "", intro: "Hi", sections: [{ heading: "A", body: "x\r\ny", junk: 1 }, { heading: "", body: "" }, "nonsense", { heading: "B" }]
  } } });
  assert.deepEqual(saved.pages.privacy, { title: "Privacy", intro: "", sections: [] });
  assert.deepEqual(saved.pages.how_it_works, { title: "How It Works", intro: "Hi", sections: [{ heading: "A", body: "x\ny" }, { heading: "B", body: "" }] });
  const many = normalizeContent({ pages: { privacy: { sections: Array.from({ length: 40 }, (_, i) => ({ heading: "S" + i, body: "z".repeat(9000) })) } } });
  assert.equal(many.pages.privacy.sections.length, 20);
  assert.equal(many.pages.privacy.sections[0].body.length, 8000);
}

// ---- 2. a page: text, lists, escaping, address, contact, request button -------------------------------------------
{
  const content = normalizeContent({ contact_email: "shop@example.com", pages: { how_it_works: { title: "How <it> works", intro: "First line\nsecond", sections: [
    { heading: "Packing & shipping", body: "Para one\nline two\n\n- a <b>\n- b\n\nAfter" }
  ] } } });
  const html = renderInfoPage(content, "how_it_works");
  assert.match(html, /<title>How &lt;it&gt; works - Martin Audio Labs<\/title>/);
  assert.match(html, /<meta name="description" content="First line">/);
  assert.match(html, /<link rel="canonical" href="https:\/\/martinaudiolab\.com\/how-it-works">/);
  assert.match(html, /<h1>How &lt;it&gt; works<\/h1>/);
  assert.match(html, /<h2>Packing &amp; shipping<\/h2><p>Para one<br>line two<\/p><ul><li>a &lt;b&gt;<\/li><li>b<\/li><\/ul><p>After<\/p>/);
  assert.match(html, /<p class="info-contact">Questions\? <a href="mailto:shop@example\.com">shop@example\.com<\/a><\/p>/);
  assert.match(html, /class="next-step"/, "How it works ends with the request button");
  assert.doesNotMatch(renderInfoPage(content, "privacy"), /class="next-step"/, "the privacy policy does not");
  assert.match(html, /<body class="navbar info">/);
}

// ---- 3. links: the footer on every page, and the request form --------------------------------------------------------
{
  const content = normalizeContent({ pages: { privacy: { title: "Privacy & You" } } });
  const footer = footerHtml(content);
  assert.match(footer, /<span class="foot-links"><a href="\/bozak\/">Bozak Archive<\/a><a href="\/how-it-works">How It Works<\/a><a href="\/privacy">Privacy &amp; You<\/a><\/span>/);
  const request = renderRequest(content);
  assert.match(request, /<p class="request-how">New here\? <a href="\/how-it-works">How It Works<\/a>/);
  assert.match(request, /<p class="field-hint">Photos help: once I reply, send a few pictures of the unit back by email\.<\/p>/);
  assert.match(request, /<p class="form-privacy">[^<]*<a href="\/privacy">Privacy &amp; You<\/a><\/p>/);

  const site = builtSite();
  for (const p of INFO_PAGES) {
    const html = fs.readFileSync(path.join(site, p.file), "utf8");
    assert.match(html, /<article class="info-page">/, p.file + " is built");
  }
  const sitemap = fs.readFileSync(path.join(site, "sitemap.xml"), "utf8");
  assert.match(sitemap, /<loc>https:\/\/martinaudiolab\.com\/how-it-works<\/loc>/);
  assert.match(sitemap, /<loc>https:\/\/martinaudiolab\.com\/privacy<\/loc>/);
  const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? (e.name === "admin" ? [] : walk(path.join(dir, e.name))) : e.name.endsWith(".html") ? [path.join(dir, e.name)] : []);
  for (const file of walk(site)) {
    const html = fs.readFileSync(file, "utf8");
    if (!html.includes('<footer class="site-foot">')) continue;
    assert.match(html, /<a href="\/how-it-works">[^<]+<\/a><a href="\/privacy">[^<]+<\/a>/, path.relative(site, file) + " links both pages");
  }
}

// ---- 4. PayPal links ------------------------------------------------------------------------------------------------------
{
  for (const ok of ["https://www.paypal.com/ncp/payment/ABC123", "https://paypal.com/ncp/payment/X", "https://paypal.me/martin/25", "https://www.PayPal.me/x"]) assert.ok(isPaypalLink(ok), ok);
  for (const bad of ["http://www.paypal.com/ncp/payment/A", "https://paypal.com.evil.example/x", "https://evil.example/paypal.com/x", "https://www.paypal.com/",
    "https://www.paypal.com/a b", 'https://www.paypal.com/a"onclick', "javascript:alert(1)", "https://www.paypal.com/" + "a".repeat(300), null, 5]) assert.ok(!isPaypalLink(bad), String(bad));

  const data = { shop: { email: "shop@example.com" }, items: [
    { slug: "on-sale", title: "On sale", price: 10, buy_link: " https://www.paypal.com/ncp/payment/AAA " },
    { slug: "pending", title: "Pending", status: "pending", buy_link: "https://www.paypal.com/ncp/payment/BBB" },
    { slug: "sold", title: "Sold", status: "sold", buy_link: "https://www.paypal.com/ncp/payment/CCC" },
    { slug: "plain", title: "Plain" },
    { slug: "bad", title: "Bad", buy_link: "https://evil.example/pay" }
  ] };
  assert.deepEqual(validateShop(JSON.parse(JSON.stringify(data))).errors, ["Item 5 (Bad): buy_link must be an https address on paypal.com or paypal.me"]);
  const shop = normalizeShop(data);
  assert.deepEqual(shop.items.map((i) => i.buy_link), ["https://www.paypal.com/ncp/payment/AAA", "https://www.paypal.com/ncp/payment/BBB", "https://www.paypal.com/ncp/payment/CCC", undefined, undefined]);
  validateShop(shop);
  const pages = renderShop(shop, { content: normalizeContent({}) });
  const actions = (name) => (pages[name].match(/<p class="shop-actions">[\s\S]*?<\/p>/) || [""])[0];
  assert.match(actions("on-sale.html"), /^<p class="shop-actions"><a class="btn" href="https:\/\/www\.paypal\.com\/ncp\/payment\/AAA" rel="noopener">Buy with PayPal<\/a><a class="btn ghost" href="mailto:shop@example\.com\?[^"]*">Ask a question<\/a><\/p>$/);
  assert.match(actions("pending.html"), /^<p class="shop-actions"><a class="btn" href="mailto:[^"]*">Inquire about this item<\/a><\/p>$/, "a pending sale has no Buy button");
  assert.equal(actions("sold.html"), "");
  assert.match(pages["sold.html"], /This item has been sold\./);
  assert.doesNotMatch(pages["sold.html"], /paypal/i);
  assert.match(actions("plain.html"), /Inquire about this item/);
  assert.doesNotMatch(pages["plain.html"], /Buy with PayPal/);
  // the build renders the data file as it is: an address that is not PayPal never becomes a button
  const raw = JSON.parse(JSON.stringify(data));
  validateShop(raw);
  assert.doesNotMatch(renderShop(raw, { content: normalizeContent({}) })["bad.html"], /evil\.example/);
}

// ---- 5. HSTS --------------------------------------------------------------------------------------------------------------
{
  const headers = fs.readFileSync(path.join(ROOT, "site/_headers"), "utf8");
  assert.match(headers, /^\/\*\n  Strict-Transport-Security: max-age=31536000\n/m);
}

console.log("pages and PayPal: ok");
