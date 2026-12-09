# Pre-launch task sheet

Audit of 2026-12-09: the docs (`ADMIN.md`, `SHOP.md`), all source code, the 24 test suites (all pass), and a crawl and
visual pass of both live addresses at desktop and phone widths.

**Done** items are marked ✅ with the date. **Who:** *You* = content, business decision or dashboard setting. *Code* = a change in this repository.
**Size:** S = under an hour, M = half a day, L = a day or more.

## Where things stand

The plumbing is in good shape: the build and publish pipeline, the admin's GitHub sign-in (PKCE, origin check,
server-side sanitising), the security headers, the phone menu, the 404 page, robots and sitemap on the main host, and
cookie-free analytics all work. The tests pass.

What stops a launch is **content and setup, not code**: every blog post is test content, the homepage headline still
says "FAT EDITION", there is no final domain, and two copies of the site are live. After that, the biggest gaps are
the pages a service business needs (how it works, pricing guidance, shipping, policies), share previews for forum and
social links, and a way to edit a post after publishing.

---

## P0: Launch blockers

| ID | Task | Why / evidence | Who | Size |
| --- | --- | --- | --- | --- |
| L1 | Delete all 10 test blog posts | Stereo: `213213213`, `888`, `hmmm-it-seems-you-are-a-gentleman`, `lets-try-this-again`. Radio: `543`. Test Equipment: `123`, `12345`, `555`, `987`, `xd`. They are live and in the sitemap; `/blog/` shows summaries like "among us" and "MEME MACHINE…" text. Use **Manage Blog Posts**. | You | S |
| L2 | Publish real launch posts, at least 1 or 2 per section | With L1 done, all three sections and `/blog/` are empty ("No posts yet"). The homepage rows link to them as "See the work". | You | L |
| L3 | Replace the homepage headline | "High end audio and radio restorations. FAT EDITION" is the banner heading, the browser tab title and the search-result title. **Homepage** tab. | You | S |
| L4 | Write the Zenith 6D221 listing | Description is placeholder ("test Fully restored." x10), summary is "Fully restored.", no detail rows. Say what was done, condition, and how it ships (a $500 radio). | You | S |
| L5 | Keep one live copy of the site | **Still open (yours):** delete the stray `martinaudiolab` Worker in the Cloudflare dashboard (**Workers & Pages > martinaudiolab > Settings > Delete**). It serves the repo files without the build at `martinaudiolab.thealexandersound.workers.dev`. `martinaudiolab-main`'s own workers.dev address is turned off as of 2026-12-09 (L7). | You | S |
| L6 | Move to the real domain | ✅ 2026-12-09: `martinaudiolab.com` (Porkbun, Cloudflare DNS) is a custom domain on `martinaudiolab-main`; the publisher's `SITE_ORIGIN` and the sitemap use it, and the admin is at `martinaudiolab.com/admin/`. **Still open (yours):** add `martinaudiolab.com` in Web Analytics, and send a test request (L8) to confirm Formspree accepts the new address. | You + Code | M |
| L7 | One canonical address | ✅ 2026-12-09: `www` 301s to the domain (Redirect Rule), http 301s to https (Always Use HTTPS), and `martinaudiolab-main`'s workers.dev and preview addresses are off (`wrangler.jsonc`). | You + Code | S |
| L8 | Test the request form end to end | Send a real request from the live site; confirm it arrives and not in spam. Check your Formspree plan's monthly submission limit (the free tier is small). Optional: Formspree auto-reply to the customer. | You | S |
| L9 | Fix contradicting copy | ✅ 2026-12-09: the Stereo description no longer lists tape decks. **Still open (yours, on the Request tab):** the Request intro says "I am fairly busy but I will respond when I can"; the success message promises "within 1-2 business days". | You | S |
| L10 | Business email address | A personal Gmail address is in the footer of every page, the About page and every shop Inquire button, where scrapers collect it. Use an address on the domain (Cloudflare Email Routing forwards for free), set on **Global**, **About** and **Shop page text**. | You | S |
| L11 | Privacy policy and sales terms | No page mentions privacy, shipping, returns or warranty. The form collects names and emails (processed by Formspree) and the shop sells goods. Minimum: privacy policy; shipping and returns for parts; warranty and service terms for restorations (estimates, deposits, liability while a unit is with you, abandoned units). Link them from the footer. | You (text) + Code (pages, footer) | M |

## P1: Should be in place at launch

### Restoration service (the core business)

| ID | Task | Why / evidence | Who | Size |
| --- | --- | --- | --- | --- |
| S1 | "How it works" / Services page | Nothing tells a customer what happens after the form: estimate, how to ship or drop off, bench fee or price ranges, turnaround or backlog, warranty, how to pack vintage gear safely, service area. This is the biggest missing page. Can include an FAQ. | You (text) + Code | M |
| S2 | Request form fields | ✅ 2026-12-09: added optional Phone, Location (required), *What are you looking for?* and *How will the unit reach me?* (each defaults to "Not sure yet"). Still open: the consent tick (needs L11's privacy page), and photos. Original note: add location (city/state/country: decides shipping vs drop-off), how the unit will reach you, repair vs full restoration, optional phone, consent tick linking the privacy policy. Photos: Formspree file uploads need a paid plan, so either upgrade or say "reply to my email with photos". | Code | S |
| S3 | Call to action in the homepage banner | ✅ 2026-12-09: **Request a Restoration** and **Visit the Shop** buttons. Originally: the banner has a heading and subtitle but no button. Add "Request a Restoration" (and "Shop"). | Code | S |
| S4 | Stronger spam protection on the form | Only a honeypot field today. Turn on Formspree's spam filtering or captcha before the address is public (needs a CSP update if a captcha script is added). | You + Code | S |

### Shop

| ID | Task | Why / evidence | Who | Size |
| --- | --- | --- | --- | --- |
| S5 | Decide how people pay | Every purchase is a `mailto:` link: it does nothing for visitors with no mail app set up, and is heavy friction for a $2 adapter. Options: a Stripe Payment Link or PayPal button per item (no server needed: a "Buy link" field in Shop Builder plus a CSP entry), or swap `mailto:` for a short inquiry form. | You (decide) + Code | M |
| S6 | Shipping and returns on every listing | No shipping cost, regions, handling time or returns. A short block from one shared setting is enough. | You + Code | S |
| S7 | Inquire button on phones | ✅ 2026-12-09: the button now sits under the price, above the description. Originally: at 375 px wide, the BA312 page's button is about 2,500 px down (three screens), under the full description. `ADMIN.md` says it should be on the first screen. Move the action above the description, or use a sticky bar. | Code | S |

### Search and sharing

| ID | Task | Why / evidence | Who | Size |
| --- | --- | --- | --- | --- |
| S8 | Share previews (Open Graph + Twitter card) | ✅ 2026-12-09: every public page has share tags; the picture is the page banner, else its first photo, else the homepage banner (`shared/site-head.mjs`). | Code | M |
| S9 | Canonical link on every page | ✅ 2026-12-09: on every public page except the 404. | Code | S |
| S10 | Structured data (JSON-LD) | None today. Product (price, availability) on listings, BlogPosting on posts, Organization or LocalBusiness on the homepage, BreadcrumbList where crumbs exist. Enables rich results. | Code | M |
| S11 | Better meta descriptions | Homepage uses the subtitle; Request is "Request a restoration from Martin Audio Labs"; both MT200 adapters share "Quality output transistor adapter." | You | S |
| S12 | Search Console and Bing Webmaster Tools | Ready now: verify `martinaudiolab.com` (a DNS TXT record in Cloudflare) and submit `https://martinaudiolab.com/sitemap.xml`. | You | S |

### Accessibility and polish

| ID | Task | Why / evidence | Who | Size |
| --- | --- | --- | --- | --- |
| S13 | Alt text for post photos | ✅ 2026-12-09: a new photo opens its **Alt text** box straight away, and **Publish post** asks when any photo has none. (The box already existed but only showed after selecting a photo, so 8 of 9 photos on each post had empty `alt`.) Existing posts keep their empty alt text. | Code | S |
| S14 | Homepage paragraphs | ✅ 2026-12-09: fixed. Originally: section descriptions on the homepage contain a blank line, but `renderHome` puts the text in one `<p>`, so it renders as one run-on paragraph. The About cards already split paragraphs; reuse that. | Code | S |
| S15 | Skip-to-content link | ✅ 2026-12-09: on every public page except the 404. | Code | S |
| S16 | ~~Floating bar over content~~ | Not a bug. Rechecked with the browser pane visible: the bar turns solid once the banner scrolls under it. The audit saw it in a hidden pane, where the page's scroll animation does not run. | n/a | n/a |

### Admin

| ID | Task | Why / evidence | Who | Size |
| --- | --- | --- | --- | --- |
| S17 | Edit a published post | **Manage Blog Posts** can only delete. Fixing a typo means deleting and rebuilding the post, photos included. Add **Edit**: load the post into the Post Builder and republish it in place, keeping its address and date. | Code | L |

---

## P2: Soon after launch

| ID | Task | Why / evidence | Who | Size |
| --- | --- | --- | --- | --- |
| P1 | Small image copies for cards and thumbnails | Every card and thumbnail loads the full 1600-2000 px photo (190-450 KB each). `/blog/` loads about 3 MB of pictures; the 60 px shop thumbnails each load a full photo. The admin already resizes in the browser: also save a 600 px copy and use `srcset`. Consider WebP. | Code | M |
| P2 | Revisit image caching | Images are `no-cache` (revalidated on every view). Uploaded files get unique names, so long caching is safe for them; `ADMIN.md` records why it was removed, so retest before changing. | Code | S |
| P3 | RSS/Atom feed for the blog | A natural fit for hobbyist readers; add a `<link rel="alternate">` in the head. | Code | S |
| P4 | Video embeds in posts | The sanitiser drops `iframe`, `video` and `audio`, so no YouTube before/after sound demos. Allow `youtube-nocookie.com` embeds only, plus a CSP `frame-src`. | Code | M |
| P5 | Drafts on any device | Drafts live in one browser's local storage, one at a time. Save them to the repository (a drafts folder or branch). | Code | M |
| P6 | Deploy status in the admin | After Save or Publish nothing says when the live site has updated (about 2 minutes). Show the workflow run or poll for the new version. | Code | M |
| P7 | Fill the hidden trust fields | `trust_line` (homepage), `location` and `response_time` (About) are built but empty, so hidden. | You | S |
| P8 | Testimonials | No reviews or customer quotes anywhere. A short section on the homepage or About, with permission. | You + Code | M |
| P9 | Profile links in the footer | YouTube, Instagram, eBay feedback, forum username: none are linked. | You + Code | S |
| P10 | Distinct default photos | `banner.jpg` and the three `category-*.jpg` fallbacks are the same file. It currently shows as the Shop banner, the first About card and a blog banner. | You | S |
| P11 | Copy edits | "finnicky" → "finicky"; "This boards been gold plated" → "This board has been gold plated"; "draw attention to itself" → "themselves" (BA312); "Every single modern high end audio products embraces" → "Every modern high-end audio product embraces" (About). The BA312 copy names a competitor and claims lowest noise: a measurement plot would back that up. | You | S |
| P12 | Parts stock | Parts sell in quantity but only have available / pending / sold. An optional "in stock" or "low stock" note. | Code | S |
| P13 | HSTS header | Add `Strict-Transport-Security` in `site/_headers` once on the custom domain. | Code | S |
| P14 | Uptime monitoring | Nothing watches the site or the publisher Worker. A free monitor on both. | You | S |
| P15 | Trademark check | "Martin Audio" is an established loudspeaker brand. Worth a quick trademark search before investing in the domain and branding. | You | S |

## P3: Later, as the site grows

| ID | Task | Note | Who | Size |
| --- | --- | --- | --- | --- |
| F1 | Pagination or "load more" | Section and blog pages list every post on one page. Needed past about 12 posts. | Code | M |
| F2 | Site search | Posts and shop, with a small index built at build time. | Code | M |
| F3 | Shop category filter | Radio / Parts / ... once there are more listings. | Code | S |
| F4 | Clean internal links | `.html` addresses answer with a temporary 307 to the clean address, and post pages link `index.html` in their meta line, an extra hop. Use clean addresses everywhere. | Code | S |
| F5 | Admin session survives reload | The session is held in memory only, so reloading `/admin` signs you out. | Code | S |
| F6 | Photo storage | Photos are committed to git (90 images, 26 MB; `.git` is 89 MB). Fine for now; move to R2 if the library grows into gigabytes. The publisher refuses to save once the repository tree is too large to list. | Code | L |
| F7 | Web manifest and `theme-color` | Minor polish for phone home screens. | Code | S |

---

## Decisions needed from you

1. ~~**Domain:** which one, and is `martinaudiolab.com` yours? (L6)~~ Decided 2026-12-09: `martinaudiolab.com`.
2. **Payments:** Stripe or PayPal links, an inquiry form, or keep email? (S5)
3. **Pricing on the site:** published ranges, a bench/evaluation fee, or "estimate after inspection"? (S1)
4. **Photos with requests:** paid Formspree with uploads, or "reply with photos"? (S2)
5. **Video:** allow YouTube embeds in posts? (P4)

## Suggested order

1. **Address first** (L5, L6, L7): done 2026-12-09 apart from deleting the stray Worker (L5) and adding the domain in Web Analytics.
2. **Admin cleanup, about 30 minutes** (L1, L3, L4, L9, L10): delete test posts, fix the headline and copy.
3. **One code pass** for the small items. Done 2026-12-09: S2, S3, S7, S13, S14, S15. Left: S8, S9, S10 (need the domain), L11 pages, P13.
4. **Writing:** launch posts (L2), How it works (S1), policies (L11), shop text (S6, S11).
5. **Payments** once decided (S5), then **Edit post** (S17).
6. **Final check:** form test (L8), Search Console (S12), a pass on iPhone Safari and Android Chrome, view the source of every page type for leftover test text, run `npm test`.
