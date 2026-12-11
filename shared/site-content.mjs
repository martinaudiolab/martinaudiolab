// The editable site content (site-data/site-content.json): defaults and a
// normalizer that reduces untrusted input to known, size-limited fields.
// Pure code, shared by the admin API (publisher/worker.js) and the build scripts.

import { BLOG_HUB, SECTIONS } from "./sections.mjs";
import { DEFAULT_PAGES, INFO_PAGES } from "./site-pages.mjs";

export const CONTENT_PATH = "site-data/site-content.json";

const text = (v, max, fallback) => (typeof v === "string" ? v.replace(/\r\n/g, "\n").trim().slice(0, max) : fallback === undefined ? "" : fallback);
const str = (v, max, fallback) => {
  const out = typeof v === "string" ? v.replace(/\r\n/g, "\n").trim().slice(0, max) : "";
  return out || (fallback === undefined ? "" : fallback);
};

/** Site-relative paths ("shop/index.html", "about.html#top"), http(s) and mailto only. */
export function safeHref(value) {
  if (typeof value !== "string") return false;
  const v = value.trim();
  if (/^(https?:\/\/|mailto:)[^\s"'<>]+$/i.test(v)) return true;
  return /^[a-zA-Z0-9][a-zA-Z0-9._\/-]*(#[a-zA-Z0-9_-]*)?$/.test(v) && !v.includes("..") && !v.includes("//");
}

/** Image paths inside the site's images/ folder, or an https URL. */
export function safeImage(value) {
  if (typeof value !== "string") return false;
  const v = value.trim();
  // External images: https only, a plain image file name, and no characters that could end a CSS url().
  if (/^https:\/\/[A-Za-z0-9._~%\/:@!$&*+,=-]+\.(jpe?g|png|webp)(\?[A-Za-z0-9._~%\/:@!$&*+,=-]*)?$/i.test(v)) return true;
  return /^images\/[a-zA-Z0-9][a-zA-Z0-9._\/-]*\.(jpe?g|png|webp)$/.test(v) && !v.includes("..") && !v.includes("//");
}

const httpsUrl = (v, fallback) => (typeof v === "string" && /^https:\/\/[^\s"'<>]+$/i.test(v.trim()) ? v.trim().slice(0, 300) : fallback);
const href = (v, fallback) => (safeHref(v) ? v.trim() : fallback);
const image = (v, fallback) => (safeImage(v) ? v.trim() : fallback);

export const DEFAULT_NAV = [
  { label: "Home", href: "index.html" },
  { label: "Shop", href: "shop/index.html" },
  { label: "Request a Restoration", href: "request.html" },
  {
    label: BLOG_HUB.name,
    children: [{ label: "All Posts", href: BLOG_HUB.href }].concat(SECTIONS.map((s) => ({ label: s.name, href: s.folder + "/index.html" })))
  },
  { label: "About Me", href: "about.html" }
];

const CTA_DEFAULT = "See the work";
const DEFAULT_CATEGORIES = SECTIONS.map((s) => ({
  label: s.name, description: s.description, cta_label: CTA_DEFAULT, href: s.folder + "/index.html", image: s.image
}));

const BOZAK_INTRO = "An archive of all things Rudy Bozak: brochures, price lists, operating manuals and schematics, interviews, and technical papers on Bozak loudspeakers.\n\n" +
  "Much of this material was shared in the Bozak Yahoo group, and a great deal of it was lost when Yahoo Groups closed. It is kept here so it stays available to everyone. Every document can be read right on the page, or downloaded.";
const CROSSOVERS_INTRO = "The crossover networks in Bozak loudspeakers, model by model: schematics, photos and documents, then modifications and bi-amping.";
const DRIVERS_INTRO = "The drivers Rudy Bozak designed and built: the B-200 tweeter, the B-209 midrange and the B-199 woofer, and the versions made over the years.";

export const MAX = { nav: 8, navChildren: 8, categories: 6, sections: 12, heroSlides: 4, pageSections: 20 };

/**
 * A text page from the Pages tab: a title, an intro and sections of a heading and text. A page that was never saved
 * gets its starting text from site-pages.mjs; once saved, an emptied intro or section list stays empty.
 */
function infoPage(input, fallback) {
  const o = input && typeof input === "object" ? input : {};
  const sections = Array.isArray(o.sections)
    ? o.sections.slice(0, MAX.pageSections)
      .map((s) => (s && typeof s === "object" ? { heading: str(s.heading, 120), body: text(s.body, 8000, "") } : null))
      .filter((s) => s && (s.heading || s.body))
    : fallback.sections.map((s) => ({ heading: s.heading, body: s.body }));
  return {
    title: str(o.title, 80, fallback.title),
    intro: typeof o.intro === "string" ? text(o.intro, 600) : fallback.intro,
    sections
  };
}

function normalizeNav(input) {
  const list = Array.isArray(input) ? input : null;
  if (!list) return DEFAULT_NAV.map((item) => JSON.parse(JSON.stringify(item)));
  const out = [];
  for (const raw of list.slice(0, MAX.nav)) {
    if (!raw || typeof raw !== "object") continue;
    const label = str(raw.label, 40);
    if (!label) continue;
    const children = Array.isArray(raw.children)
      ? raw.children.slice(0, MAX.navChildren).map((c) => (c && typeof c === "object" ? { label: str(c.label, 40), href: href(c.href, "") } : null)).filter((c) => c && c.label && c.href)
      : [];
    if (children.length) out.push({ label, children });
    else if (href(raw.href, "")) out.push({ label, href: raw.href.trim() });
  }
  return out.length ? out : DEFAULT_NAV.map((item) => JSON.parse(JSON.stringify(item)));
}

/** Up to four slideshow images; falls back to the legacy single image, then to the default photo. */
function heroSlides(hero, fallback) {
  const source = Array.isArray(hero.slides) ? hero.slides : hero.image ? [{ image: hero.image }] : [];
  const slides = source.slice(0, MAX.heroSlides)
    .map((slide) => {
      const o = slide && typeof slide === "object" ? slide : {};
      return { image: image(o.image, ""), alt: text(o.alt, 160, "") };
    })
    .filter((slide) => slide.image);
  return slides.length ? slides : [{ image: fallback || "images/banner.jpg", alt: "" }];
}

/**
 * The Cloudflare Web Analytics site token. Either the token itself or the whole snippet Cloudflare shows can be
 * pasted; anything that is not a plain token gives "" (no statistics script).
 */
export function analyticsToken(value) {
  const v = typeof value === "string" ? value.trim() : "";
  const fromSnippet = v.match(/["']?token["']?\s*[:=]\s*["']?([A-Za-z0-9]{16,64})/);
  const token = fromSnippet ? fromSnippet[1] : v;
  return /^[A-Za-z0-9]{16,64}$/.test(token) ? token : "";
}

/**
 * Returns a complete, safe content object. Unknown keys are dropped; missing or
 * invalid values fall back to the defaults.
 */
export function normalizeContent(input) {
  const c = input && typeof input === "object" ? input : {};
  const h = c.homepage && typeof c.homepage === "object" ? c.homepage : {};
  const hero = h.hero && typeof h.hero === "object" ? h.hero : {};
  const pc = h.product_carousel && typeof h.product_carousel === "object" ? h.product_carousel : {};
  const vl = pc.view_all_link && typeof pc.view_all_link === "object" ? pc.view_all_link : {};
  const sh = c.shop_hero && typeof c.shop_hero === "object" ? c.shop_hero : {};
  const bh = c.blog_hero && typeof c.blog_hero === "object" ? c.blog_hero : {};
  const rb = c.request_background && typeof c.request_background === "object" ? c.request_background : {};
  const r = c.request && typeof c.request === "object" ? c.request : {};
  const a = c.about && typeof c.about === "object" ? c.about : {};
  const ac = a.contact && typeof a.contact === "object" ? a.contact : {};
  const pg = c.pages && typeof c.pages === "object" ? c.pages : {};
  const bz = c.bozak && typeof c.bozak === "object" ? c.bozak : {};
  // a text for each driver version or crossover model, by its key in the catalog
  const texts = (map) => {
    const m = map && typeof map === "object" ? map : {};
    return Object.fromEntries(Object.keys(m).filter((k) => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(k) && k.length <= 40 && typeof m[k] === "string" && m[k].trim())
      .slice(0, 80).map((k) => [k, text(m[k], 8000)]));
  };

  const contactEmail = /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/.test(String(c.contact_email || "").trim()) ? c.contact_email.trim().slice(0, 120) : "thealexandersound@gmail.com";

  const categories = (Array.isArray(h.categories) ? h.categories : DEFAULT_CATEGORIES).slice(0, MAX.categories)
    .map((cat, i) => {
      const d = DEFAULT_CATEGORIES[i] || { label: "", description: "", cta_label: CTA_DEFAULT, href: "", image: "" };
      const o = cat && typeof cat === "object" ? cat : {};
      return {
        label: str(o.label, 60, d.label),
        description: typeof o.description === "string" ? text(o.description, 400) : d.description,
        cta_label: str(o.cta_label, 40, d.cta_label),
        href: href(o.href, d.href),
        // an explicitly empty image is kept: the row then renders as text only
        image: o.image === "" ? "" : image(o.image, d.image)
      };
    }).filter((cat) => cat.label && cat.href);

  return {
    site_name: str(c.site_name, 60, "Martin Audio Labs"),
    contact_email: contactEmail,
    analytics_token: analyticsToken(c.analytics_token),
    nav_items: normalizeNav(c.nav_items),
    homepage: {
      hero: {
        slides: heroSlides(hero),
        title: str(hero.title, 120, "High end audio and radio restorations."),
        subtitle: text(hero.subtitle, 200, "Stereo, radio and test equipment, restored with quality first")
      },
      categories: categories.length ? categories : JSON.parse(JSON.stringify(DEFAULT_CATEGORIES)),
      product_carousel: {
        enabled: pc.enabled === undefined ? true : pc.enabled === true,
        heading: str(pc.heading, 60, "For Sale Now"),
        view_all_link: { label: str(vl.label, 40, "View All"), href: href(vl.href, "shop/index.html") }
      },
      trust_line: text(h.trust_line, 240, "")
    },
    shop_hero: { slides: heroSlides(sh) },
    // each blog page has its own banner slideshow: "all" is the Restoration Blog page, the rest are the sections
    blog_hero: Object.fromEntries([["all", "images/banner.jpg"]].concat(SECTIONS.map((s) => [s.key, s.image])).map(([key, fallback]) => [
      key, { slides: heroSlides(bh[key] && typeof bh[key] === "object" ? bh[key] : {}, fallback) }
    ])),
    // the request page has no banner: its pictures fill the page behind the form
    request_background: { slides: heroSlides(rb) },
    request: {
      title: str(r.title, 80, "Request a Restoration"),
      intro: text(r.intro, 600, "Have a unit that needs attention? Send me the details and I will get back to you."),
      form_action: httpsUrl(r.form_action, "https://formspree.io/f/YOUR_FORM_ID"),
      subject: str(r.subject, 120, "New Restoration Request \u2014 Martin Audio Labs"),
      success_message: str(r.success_message, 240, "Thanks \u2014 I'll get back to you within 1-2 business days.")
    },
    about: {
      title: str(a.title, 80, "About Me"),
      // Each section is a card with its own picture. Content from before the cards had a separate bio: it
      // becomes the first card, under the page title.
      sections: (typeof a.bio === "string" && a.bio.trim() ? [{ heading: str(a.title, 80, "About Me"), body: a.bio }] : [])
        .concat(Array.isArray(a.sections) ? a.sections : []).slice(0, MAX.sections)
        .map((s) => (s && typeof s === "object" ? {
          heading: str(s.heading, 120), body: text(s.body, 12000, ""), image: s.image === "" ? "" : image(s.image, "")
        } : null))
        .filter((s) => s && (s.heading || s.body)),
      contact: {
        heading: text(ac.heading, 120, "Questions or comments?"),
        email: /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/.test(String(ac.email || "").trim()) ? ac.email.trim().slice(0, 120) : ""
      },
      location: text(a.location, 160, ""),
      response_time: text(a.response_time, 160, "")
    },
    pages: Object.fromEntries(INFO_PAGES.map((p) => [p.key, infoPage(pg[p.key], DEFAULT_PAGES[p.key])])),
    // the Bozak archive's text (its documents are in site-data/bozak.json): the home page's title and introduction,
    // the Crossovers and Drivers pages' introductions, and each crossover model's and driver version's text
    bozak: {
      title: str(bz.title, 80, "The Bozak Archive"),
      intro: typeof bz.intro === "string" ? text(bz.intro, 3000) : BOZAK_INTRO,
      crossovers_intro: typeof bz.crossovers_intro === "string" ? text(bz.crossovers_intro, 3000) : CROSSOVERS_INTRO,
      drivers_intro: typeof bz.drivers_intro === "string" ? text(bz.drivers_intro, 3000) : DRIVERS_INTRO,
      crossovers: texts(bz.crossovers),
      versions: texts(bz.versions)
    }
  };
}

/** Image paths under images/site/ that this content refers to (for cleanup). */
export function contentImages(content) {
  const paths = content.homepage.hero.slides.map((s) => s.image)
    .concat(content.shop_hero.slides.map((s) => s.image))
    .concat(content.request_background.slides.map((s) => s.image))
    .concat(Object.values(content.blog_hero).flatMap((h) => h.slides.map((s) => s.image)))
    .concat(content.homepage.categories.map((c) => c.image))
    .concat(content.about.sections.map((s) => s.image));
  return paths.filter((p) => typeof p === "string" && p.startsWith("images/"));
}
