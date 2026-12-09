// The site's top navigation, built from content.nav_items. Shared by
// build/build-site.mjs, shared/shop-render.mjs and the publisher Worker.
// Pure string code: no file-system or runtime APIs.

import { DEFAULT_NAV } from "./site-content.mjs";
import { jsUrl, pageUrl } from "./site-urls.mjs";

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const external = (h) => /^(https?:|mailto:)/i.test(h);

/**
 * @param {Array}  items   content.nav_items
 * @param {string} active  site-relative path of the current page's nav entry, e.g. "stereo/index.html" ("" for none)
 * @param {string} prefix  unused: addresses are root-absolute (kept so existing callers still work)
 */
export function navHtml(items, active, prefix) {
  const list = Array.isArray(items) && items.length ? items : DEFAULT_NAV;
  const url = pageUrl;
  const link = (item, menu) => {
    const here = !external(item.href) && item.href.split("#")[0] === active;
    return '<a href="' + esc(url(item.href)) + '"' + (here ? ' class="on" aria-current="page"' : "") + (external(item.href) && !/^mailto:/i.test(item.href) ? ' rel="noopener"' : "") + ">" + esc(item.label) + "</a>";
  };
  const parts = list.map((item) => {
    if (Array.isArray(item.children) && item.children.length) {
      const hereChild = item.children.some((c) => !external(c.href) && c.href.split("#")[0] === active);
      return '<div class="dd"><button class="dd-toggle' + (hereChild ? " on" : "") + '" type="button" aria-haspopup="true" aria-expanded="false">' + esc(item.label) + "</button>" +
        '<div class="dd-menu">' + item.children.map((c) => link(c, true)).join("") + "</div></div>";
    }
    return link(item, false);
  });
  return "<nav>" + parts.join("") + "</nav>";
}

export const NAV_SCRIPT = () => '<script src="' + jsUrl("nav.js") + '" defer></script>';

const SKIP_LINK = '<a class="skip-link" href="#content">Skip to content</a>';
const SKIP_TARGET = '<div id="content" class="skip-target" tabindex="-1"></div>';
const SKIP_LINK_RE = /<a class="skip-link"[^>]*>[^<]*<\/a>/g;
const SKIP_TARGET_RE = /<div id="content" class="skip-target"[^>]*><\/div>/g;

/**
 * "Skip to content": the first thing a keyboard or screen-reader visitor reaches, jumping past the site header to
 * whatever follows it (the banner with the page title, or the page itself). The target is an empty marker right after
 * the header, so <main> keeps its plain tag (other code looks for "<main>"). A page with a <base> element (the 404
 * page) gets none: there "#content" would point at the homepage. Safe to run repeatedly.
 */
export function applySkipLink(html) {
  const out = String(html).replace(SKIP_LINK_RE, "").replace(SKIP_TARGET_RE, "");
  const header = out.indexOf('<header class="site"');
  const headerEnd = header < 0 ? -1 : out.indexOf("</header>", header);
  if (headerEnd < 0 || /<base\b/i.test(out)) return out;
  const at = headerEnd + "</header>".length;
  const withTarget = out.slice(0, at) + SKIP_TARGET + out.slice(at);
  return withTarget.replace(/<body\b[^>]*>/, (body) => body + SKIP_LINK);
}
