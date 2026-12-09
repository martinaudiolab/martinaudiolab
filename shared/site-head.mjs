// Tags in a public page's <head> that use the site's public address:
//   - the canonical link: the one address search engines should index (not www, not a workers.dev copy)
//   - share tags (Open Graph, read by Facebook, iMessage, Slack and others, plus the Twitter/X card), so a shared
//     link shows the page title, its description and a picture
// They sit in one block between <!--meta--> markers that is rebuilt every time, so running this again is safe and
// the tags follow any change to the title, description or pictures. Pure string code: shared by the build and the
// publisher Worker.

import { SECTIONS } from "./sections.mjs";
import { PUBLIC_SITE_URL, assetUrl, pageUrl } from "./site-urls.mjs";

const BLOCK = /<!--meta-->[\s\S]*?<!--\/meta-->/g;
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const decode = (s) => String(s ?? "").replace(/&(amp|lt|gt|quot|#39|#x27|nbsp);/g, (m, e) =>
  ({ amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", "#x27": "'", nbsp: " " }[e]));
const absolute = (src) => (/^https:\/\//i.test(src) ? src : src.startsWith("/") ? PUBLIC_SITE_URL + src : "");

const postPattern = new RegExp("^(?:" + SECTIONS.map((s) => s.folder).join("|") + ")/(?!index\\.html$)[a-z0-9-]+\\.html$");

/**
 * The picture a shared link shows: the banner picture the page preloads (home, shop, blog pages), else the first
 * picture in the page (a post's photo, a shop listing's photo, an About card), else the homepage banner.
 * Pictures that only load later (data-src) are skipped.
 */
function shareImage(html, content) {
  const headEnd = html.indexOf("</head>");
  const preload = html.slice(0, headEnd).match(/<link rel="preload" as="image" href="([^"]+)"/);
  if (preload) return decode(preload[1]);
  const body = html.slice(headEnd);
  const img = body.match(/<img\b[^>]*\ssrc="((?:\/images\/|https:\/\/)[^"]+)"/);
  if (img) return decode(img[1]);
  const slide = content && content.homepage && content.homepage.hero && content.homepage.hero.slides && content.homepage.hero.slides[0];
  return slide && slide.image ? assetUrl(slide.image) : "";
}

/**
 * Adds (or refreshes) the canonical link and share tags of a page. `rel` is its path under site/
 * ("index.html", "shop/zenith-6d221.html", "stereo/index.html"). The admin and pages with a <base> (the 404 page,
 * served at every missing address) get none.
 */
export function applyHeadTags(html, rel, content) {
  const out = String(html).replace(BLOCK, "");
  if (String(rel).startsWith("admin/") || /<base\b/i.test(out) || !out.includes("</head>")) return out;
  const url = PUBLIC_SITE_URL + pageUrl(rel);
  const title = decode((out.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || "").trim();
  const description = decode((out.match(/<meta name="description" content="([^"]*)"/) || [])[1] || "").trim();
  const image = absolute(shareImage(out, content));
  const meta = (property, value) => (value ? '<meta property="' + property + '" content="' + esc(value) + '">' : "");
  const tags = '<link rel="canonical" href="' + esc(url) + '">' +
    meta("og:type", postPattern.test(rel) ? "article" : "website") +
    meta("og:site_name", content && content.site_name) +
    meta("og:title", title) +
    meta("og:description", description) +
    meta("og:url", url) +
    meta("og:image", image) +
    '<meta name="twitter:card" content="' + (image ? "summary_large_image" : "summary") + '">';
  return out.replace("</head>", () => "<!--meta-->" + tags + "<!--/meta--></head>");
}
