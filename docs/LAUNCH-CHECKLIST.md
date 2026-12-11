# Pre-launch task sheet

Audit of 2026-12-09: the docs (`ADMIN.md`, `SHOP.md`), all source code, the 24 test suites (all pass), and a crawl and
visual pass of both live addresses at desktop and phone widths. **Updated 2026-12-09** after the move to
`martinaudiolab.com`, and again after the Pages tab and PayPal links (27 test suites, all pass). **Updated
2026-12-10** with the Bozak Archive (28 test suites, all pass).

**Done** items are marked ✅ with the date. **Who:** *You* = content, business decision or dashboard setting. *Code* = a change in this repository.
**Size:** S = under an hour, M = half a day, L = a day or more.

## Where things stand (2026-12-09)

**Done:** the site is live at **https://martinaudiolab.com** and nowhere else (www and http redirect to it, the
workers.dev copies answer 404). The admin works there, the request form delivers with its new fields, the test posts
are gone, the headline is fixed, every page has canonical and share tags, the sitemap is in Google Search Console and
Bing, and Web Analytics counts the domain. P0 items L1, L3, L5, L6, L7 and L8 are closed.

**Built 2026-12-09, waiting for you to review the text:** a **How it works** page (S1) and a **Privacy policy**
(L11), both on the admin's new **Pages** tab and linked from every page's footer and from the request form; a
photo note and a privacy line on the request form (S2); a **Buy with PayPal** button for any listing given a
PayPal link (S5).

**Live since 2026-12-10:** the **Bozak Archive** at `/bozak/` (see `BOZAK.md`): 121 documents and photo sets
in five collections by decade (brochures, price lists, interviews, manuals, the technical library), each readable
on its own page; a **Crossovers** page, model by model; and a **Drivers** page with photos and text for each driver
version. Linked from every page's footer. The driver texts are in; 20 documents were taken out on purpose. Your
part: write the crossover models' text on the admin's **Bozak Archive** tab, and look over the titles and dates.

**What still stops a launch (all yours):**
- Real posts (L2: the blog is empty right now).
- Read and adjust the drafted How it works and Privacy text on the **Pages** tab (S1, L11).
- The Zenith listing (L4), the Request page's reply-time wording (L9), a business email address (L10).

After that: PayPal links for the listings (S5), shipping and returns wording (S6), and editing a post after
publishing (S17).

---

## P0: Launch blockers

| ID | Task | Why / evidence | Who | Size |
| --- | --- | --- | --- | --- |
| L1 | Delete all 10 test blog posts | ✅ 2026-12-09: all ten deleted with **Manage Blog Posts**; the three sections are empty. | You | S |
| L2 | Publish real launch posts, at least 1 or 2 per section | **Next.** All three sections and `/blog/` are empty ("No posts yet"), and the homepage rows link to them as "See the work". Give each post a summary: it is the text under a shared link. | You | L |
| L3 | Replace the homepage headline | ✅ 2026-12-09: now "High end audio and radio restorations." | You | S |
| L4 | Write the Zenith 6D221 listing | Still placeholder on 2026-12-09: the description is "Fully restored. / test" repeated, the summary is "Fully restored.", no detail rows. Say what was done, condition, and how it ships (a $500 radio). **Shop Builder.** | You | S |
| L5 | Keep one live copy of the site | ✅ 2026-12-09: `martinaudiolab.thealexandersound.workers.dev` (the stray `martinaudiolab` Worker) answers 404, and so does `martinaudiolab-main`'s own workers.dev address. If the stray Worker still shows under **Workers & Pages**, it can be deleted for tidiness. | You | S |
| L6 | Move to the real domain | ✅ 2026-12-09: `martinaudiolab.com` (Porkbun, Cloudflare DNS) is a custom domain on `martinaudiolab-main`; the admin works at `martinaudiolab.com/admin/`; Formspree accepts requests from it; Web Analytics counts it (the Global tab's token is the martinaudiolab.com site's). | You + Code | M |
| L7 | One canonical address | ✅ 2026-12-09: `www` 301s to the domain (Redirect Rule), http 301s to https (Always Use HTTPS), and `martinaudiolab-main`'s workers.dev and preview addresses are off (`wrangler.jsonc`). | You + Code | S |
| L8 | Test the request form end to end | ✅ 2026-12-09: a test request from `martinaudiolab.com` arrived with every field (phone, location, service, delivery). Still worth a look: your Formspree plan's monthly submission limit, and an optional auto-reply to the customer. | You | S |
| L9 | Fix contradicting copy | ✅ 2026-12-09: the Stereo description no longer lists tape decks. **Still open (yours, on the Request tab):** the Request intro says "I am fairly busy but I will respond when I can"; the success message promises "within 1-2 business days". Make them agree. | You | S |
| L10 | Business email address | Still the Gmail address on 2026-12-09, in the footer of every page, the About page and every shop Inquire button, where scrapers collect it. Set up **Cloudflare > martinaudiolab.com > Email > Email Routing** (free) to forward an address such as `contact@martinaudiolab.com` to your Gmail, then put it on **Global** and **Shop page text**. | You | S |
| L11 | Privacy policy and sales terms | ✅ (draft) 2026-12-09: a **Privacy policy** at `/privacy`, edited on the admin's **Pages** tab and linked from every footer and the request form. It is drafted from what the site really does (Formspree, Cloudflare hosting, cookie-free Web Analytics, PayPal); **read it and adjust**. **Still open:** restoration terms (deposits, liability while a unit is with you, abandoned units, warranty) and shipping and returns for parts: decided for later, and a third page on the Pages tab is a small code change when you want one. | You (text) + Code | M |

## P1: Should be in place at launch

### Restoration service (the core business)

| ID | Task | Why / evidence | Who | Size |
| --- | --- | --- | --- | --- |
| S1 | "How it works" / Services page | ✅ (draft) 2026-12-09: **How it works** at `/how-it-works` (**Pages** tab), linked from every footer and under the request form's intro: request, reply, shipping or drop-off, the evaluation fee credited toward the work, quote, restoration, return, and packing tips. **Read it and adjust**: it promises a quote before any work, a check-in before work the quote did not cover, and payment before return; it gives no fee amount, turnaround or warranty. Add it to the menu on **Global** if you want it there. | You (text) + Code | M |
| S2 | Request form fields | ✅ 2026-12-09: added optional Phone, Location (required), *What are you looking for?* and *How will the unit reach me?* (each defaults to "Not sure yet"); a note under the description that photos are welcome by email once you reply (decided: reply with photos, free Formspree plan); a line under the button linking the privacy policy (a notice rather than a required tick). | Code | S |
| S3 | Call to action in the homepage banner | ✅ 2026-12-09: **Request a Restoration** and **Visit the Shop** buttons. Originally: the banner has a heading and subtitle but no button. Add "Request a Restoration" (and "Shop"). | Code | S |
| S4 | Stronger spam protection on the form | Only a honeypot field today. Turn on Formspree's spam filtering or captcha before the address is public (needs a CSP update if a captcha script is added). | You + Code | S |

### Shop

| ID | Task | Why / evidence | Who | Size |
| --- | --- | --- | --- | --- |
| S5 | Decide how people pay | ✅ (code) 2026-12-09, decided: **PayPal payment links**. Shop Builder has a **PayPal payment link** field per item; an available item with one shows **Buy with PayPal** plus **Ask a question** (email). **Still open (yours):** create a link per item in PayPal (**Pay Links & Buttons**, price and shipping set there) and paste it in; deactivate it in PayPal when the item sells. Steps in `SHOP.md`. | You + Code | M |
| S6 | Shipping and returns on every listing | No shipping cost, regions, handling time or returns. A short block from one shared setting is enough. | You + Code | S |
| S7 | Inquire button on phones | ✅ 2026-12-09: the button now sits under the price, above the description. Originally: at 375 px wide, the BA312 page's button is about 2,500 px down (three screens), under the full description. `ADMIN.md` says it should be on the first screen. Move the action above the description, or use a sticky bar. | Code | S |

### Search and sharing

| ID | Task | Why / evidence | Who | Size |
| --- | --- | --- | --- | --- |
| S8 | Share previews (Open Graph + Twitter card) | ✅ 2026-12-09: every public page has share tags; the picture is the page banner, else its first photo, else the homepage banner (`shared/site-head.mjs`). | Code | M |
| S9 | Canonical link on every page | ✅ 2026-12-09: on every public page except the 404. | Code | S |
| S10 | Structured data (JSON-LD) | None today. Product (price, availability) on listings, BlogPosting on posts, Organization or LocalBusiness on the homepage, BreadcrumbList where crumbs exist. Enables rich results. | Code | M |
| S11 | Better meta descriptions | Homepage uses the subtitle; Request is "Request a restoration from Martin Audio Labs"; both MT200 adapters share "Quality output transistor adapter." | You | S |
| S12 | Search Console and Bing Webmaster Tools | ✅ 2026-12-09: domain verified in Search Console, sitemap read (13 pages), homepage indexing requested; Bing imported the site from Search Console. Google's first result showed the domain's history from before you owned it (a redirect to another site); the requested recrawl replaces it. Check **Pages** in Search Console in a week. | You | S |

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
| P11 | Copy edits | Still present on 2026-12-09. Shop: "finnicky" → "finicky"; "This boards been gold plated" → "This board has been gold plated"; "draw attention to itself" → "themselves" (BA312). About: "Every single modern high end audio products embraces" → "Every modern high-end audio product embraces". The BA312 copy names a competitor and claims lowest noise: a measurement plot would back that up. | You | S |
| P12 | Parts stock | Parts sell in quantity but only have available / pending / sold. An optional "in stock" or "low stock" note. | Code | S |
| P13 | HSTS header | ✅ 2026-12-09: `Strict-Transport-Security: max-age=31536000` in `site/_headers`. | Code | S |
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
| F8 | Searchable Bozak scans | The archive's PDFs are scanned pictures with no text, so search engines and the reader's own search see none of the words. Running OCR over them (adding a hidden text layer) would make every document findable by its contents. | Code | M |
| F9 | Bozak archive rights | Most documents are Bozak's own literature. A few interviews and reviews are magazine pages (Audio, Billboard and others): decide whether to keep them in full, link to them, or ask. | You | S |

---

## Decisions needed from you

1. ~~**Domain:** which one, and is `martinaudiolab.com` yours? (L6)~~ Decided 2026-12-09: `martinaudiolab.com`.
2. ~~**Payments**~~ Decided 2026-12-09: **PayPal buttons**, one PayPal payment link per listing (S5).
3. ~~**Pricing on the site**~~ Decided 2026-12-09: a fixed **evaluation fee**, credited toward the repair if the customer goes ahead (S1).
4. ~~**Photos with requests**~~ Decided 2026-12-09: **reply with photos** (free Formspree plan, S2).
5. **Pages** decided 2026-12-09: **How it works** and **Privacy policy** first; restoration terms and shipping/returns later.
6. **Video:** allow YouTube embeds in posts? (P4)

## Suggested order

1. ~~**Address first** (L5, L6, L7)~~: done 2026-12-09.
2. **Admin cleanup** (L4, L9, L10, P11): the Zenith text, the reply-time wording, the business email, the typos. L1 and L3 done.
3. ~~**One code pass** for the small items~~: done 2026-12-09 and 2026-12-09 (S2, S3, S7, S8, S9, S13, S14, S15).
4. **Policy and "How it works" pages** (L11, S1): built 2026-12-09; review the drafted text on the **Pages** tab.
5. **Writing:** launch posts (L2), shop text (S6, S11).
6. **PayPal links** for each listing (S5, code done), then **Edit post** (S17).
7. **Final check:** a pass on iPhone Safari and Android Chrome, view the source of every page type for leftover test text, run `npm test`. (L8 form test and S12 Search Console done.)
