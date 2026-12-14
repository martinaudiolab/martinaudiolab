// The Restoration Blog landing page (site/blog/index.html): every post from every
// section, newest first, with a link to each section. Generated at build time from the
// section pages, so it stays current whenever posts are published or deleted.
// Pure string code: the build supplies the section pages' HTML.

import { BLOG_HUB, SECTIONS } from "./sections.mjs";
import { cardHtml, listingsOf } from "./site-posts.mjs";
import { heroHtml, heroPreloadHtml, shell } from "./site-render.mjs";
import { assetUrl, jsUrl, pageUrl } from "./site-urls.mjs";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/** Dates on listings are "October 9, 2026"; anything unparseable sorts last. */
const timeOf = (label) => {
  const t = Date.parse(String(label).replace(/(\d)(?:st|nd|rd|th)\b/, "$1") + " UTC");
  return Number.isNaN(t) ? 0 : t;
};

/** The banner slideshow of a blog page (key: "all" or a section key) with the page title on it, wrapped in markers so it can be replaced. */
export function blogHeroHtml(content, key, label) {
  const hero = content.blog_hero[key] || content.blog_hero.all;
  return "<!--hero-->" + heroHtml({ slides: hero.slides, label: label, title: label }) + "<!--/hero-->";
}

const HERO_BLOCK = /<!--hero-->[\s\S]*?<!--\/hero-->/;
const CHIPS_BLOCK = /<!--chips-->[\s\S]*?<!--\/chips-->/g;

/** The row of blog page buttons (All, then each section) with the current page highlighted. key: "all" or a section key. */
export function blogChipsHtml(key) {
  const chip = (href, label, on) => '<a href="' + esc(pageUrl(href)) + '"' + (on ? ' class="on" aria-current="page"' : "") + ">" + esc(label) + "</a>";
  return '<!--chips--><div class="blog-sections" role="navigation" aria-label="Blog sections">' +
    chip(BLOG_HUB.href, "All", key === "all") + SECTIONS.map((s) => chip(s.folder + "/index.html", s.name, s.key === key)).join("") +
    "</div><!--/chips-->";
}
const PRELOAD_BLOCK = /<!--hero-preload-->[\s\S]*?<!--\/hero-preload-->/;

/** The preload hint for a blog page's first banner picture, wrapped in markers so it can be replaced. */
export function blogHeroPreload(content, key) {
  const hero = content.blog_hero[key] || content.blog_hero.all;
  return "<!--hero-preload-->" + heroPreloadHtml(hero.slides) + "<!--/hero-preload-->";
}

/**
 * Gives a section page the shared look: the floating navigation over its own banner. Safe to run
 * repeatedly; the banner is replaced, never duplicated.
 */
export function applyBlogHero(html, content, key, label) {
  let out = html.replace(/<body(?: class="[^"]*")?>/, () => '<body class="home">');
  const block = blogHeroHtml(content, key, label);
  if (HERO_BLOCK.test(out)) out = out.replace(HERO_BLOCK, () => block);
  else out = out.replace("</header>", () => "</header>" + block);
  const preload = blogHeroPreload(content, key);
  if (PRELOAD_BLOCK.test(out)) out = out.replace(PRELOAD_BLOCK, () => preload);
  else out = out.replace("</head>", () => preload + "</head>");
  // the banner now carries the title, so the page's own heading and intro paragraph (above the listings) go
  const start = out.indexOf("<main");
  const listings = out.indexOf("<article", start);
  if (start >= 0) {
    const end = listings >= 0 ? listings : out.indexOf("</main>", start);
    const head = out.slice(start, end)
      .replace(/<h1\b[\s\S]*?<\/h1>\s*/, "")
      .replace(/<p class="intro">[\s\S]*?<\/p>\s*/, "");
    out = out.slice(0, start) + head + out.slice(end);
  }
  // the blog page buttons go first in <main>: taken out wherever they are (the publisher adds a new listing at the
  // top of <main>, so it can land above them) and put back at the start
  out = out.replace(CHIPS_BLOCK, "").replace(/<main>/, () => "<main>" + blogChipsHtml(key));
  if (!/assets\/js\/hero\.js/.test(out)) {
    const script = '<script src="' + jsUrl("hero.js") + '" defer></script>';
    const nav = out.match(/<script[^>]*nav\.js[^>]*><\/script>/);
    out = nav ? out.replace(nav[0], () => script + nav[0]) : out.replace("</body>", () => script + "</body>");
  }
  return out;
}

/** Post pages share the continuous navigation bar (no banner). */
export function applyPostBar(html) {
  return html.replace(/<body(?: class="[^"]*")?>/, () => '<body class="navbar">');
}

/**
 * @param {object} content        normalized site content
 * @param {Object<string,string>} indexByFolder  section folder -> that section page's HTML (missing sections are skipped)
 */
// A blog page with no posts yet ("No posts yet. Check back soon.") is kept out of search engines: Google reports an
// empty page as a "soft 404". The tag goes as soon as a post is listed (the build runs on every publish).
const NOINDEX = '<meta name="robots" content="noindex">';
export function markEmptyPage(html, empty) {
  const without = html.split(NOINDEX).join("");
  return empty ? without.replace("</head>", () => NOINDEX + "</head>") : without;
}

export function renderBlogHub(content, indexByFolder) {
  const posts = [];
  SECTIONS.forEach((section, order) => {
    const html = indexByFolder[section.folder];
    if (!html) return;
    listingsOf(html).forEach((post, position) => posts.push({ post, section, order, position }));
  });
  // newest first; ties keep the section order, then the section's own order
  posts.sort((a, b) => timeOf(b.post.date) - timeOf(a.post.date) || a.order - b.order || a.position - b.position);

  const cards = posts.map(({ post, section }) => {
    const href = pageUrl(section.folder + "/" + post.slug + ".html");
    // a listing's thumbnail may be a legacy "../images/..." path; either way the hub wants the absolute address
    const thumb = assetUrl((post.thumb || section.image).replace(/^(\.\.\/)+/, ""));
    return cardHtml({
      section, slug: post.slug, titleHtml: post.titleHtml, summary: post.summary, date: post.date,
      thumb, excerpt: post.excerpt, href, tagHref: pageUrl(section.folder + "/index.html")
    });
  });

  // the title is on the banner above; the page starts with the blog page buttons, "All" highlighted
  const inner = blogChipsHtml("all") + (cards.length ? cards.join("") : "<p>No posts yet. Check back soon.</p>");

  return shell(content, {
    title: BLOG_HUB.name + " - " + content.site_name,
    description: BLOG_HUB.intro,
    inner,
    active: BLOG_HUB.href,
    bodyClass: "home",
    beforeMain: blogHeroHtml(content, "all", BLOG_HUB.name),
    head: blogHeroPreload(content, "all") + (cards.length ? "" : NOINDEX),
    scripts: '<script src="' + jsUrl("hero.js") + '" defer></script>'
  });
}
