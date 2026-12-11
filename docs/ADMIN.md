# Site Admin

`/admin` is the one place to manage the site. It has eleven tabs: **Global**, **Homepage**, **Request**, **About**, **Pages**, **Bozak Archive**, **Shop** and **Blog** edit the site content, and **Shop Builder**, **Post Builder** and **Manage Blog Posts** hold the shop listing manager, the blog post editor and the published-post manager. One GitHub sign-in covers all of them, through the publisher Worker.

## Using it
1. Open `/admin`, select **Connect GitHub** and sign in with the administrator account.
2. Edit fields on the **Global**, **Homepage**, **Request**, **About**, **Pages**, **Bozak Archive**, **Shop** and **Blog** tabs.
3. Select **Save changes**. The edit is committed to GitHub and the site workflow rebuilds and deploys it, usually in under two minutes.

If the content changed somewhere else after you opened the page, saving is refused so nothing is overwritten. Reload and repeat the edit.

## Shop Builder and Post Builder tabs
The shop listing manager and the blog post editor. Each has its own Publish button; the Save changes bar applies to the content tabs only. See `SHOP.md` for how shop listings work.

Every post listed on a section page (Stereo Repair, Radio Repair, Test Equipment) has a thumbnail. In the Post Builder you can choose one; otherwise the first photo in the post is used, and a post with no photo shows the section picture. Thumbnails are small JPEGs stored in `site/images/posts/` and are removed when the post is deleted.

**Post photos** are stored as files of their own, one folder per post (`site/images/posts/<section>/<post>/1.jpg`, `2.jpg`, ...), never inside the page: the editor sends them embedded and the publisher saves each one as a file when the post is published (the same photo used twice is stored once). A post page is then a few KB of text that shows at once, with its photos loading as they scroll into view, instead of several megabytes that must all arrive before anything appears. Deleting a post removes its photo folder. The build converts any post that still has embedded photos (those published before this change), so they are fixed on the next deploy.

**Banner loading:** the first banner picture is requested with the page (with a preload hint in the page head, at high priority); the other slides are requested as soon as the page has finished loading, so they never slow down the first screen. None is lazy-loaded, and the slideshow only fades to a picture that has actually arrived. (Smaller copies for phones were considered and rejected: on a phone the banner is a tall box, so the wide photo is shown cropped at about 950 px across, which needs the full-size picture on a 2x or 3x screen.) A picture that fails to load is requested again up to three times with a short delay, so a dropped connection or a cold server does not leave a banner empty.

**Listing cards:** posts on the section pages and the Restoration Blog page are compact cards in a grid (three to a row on wide screens, two on tablets, one on phones): title, the post summary as an uppercase subtitle, the date, the picture across the card, a short excerpt taken from the post text with a Read more link, and a tag naming the section. Above them, a row of buttons (All, then each section) links the blog pages, with the current one highlighted; the build keeps it first on each page.

**Next step:** blog posts, the About page and shop listings end with a short "Request a Restoration" block linking to the request form. On the Request page, a paragraph of the intro that starts with "Note:" is shown as a small highlighted line. Blank lines the editor leaves at the end of a post are dropped when it is published. The build brings every existing listing to this layout and refreshes the excerpts; new posts are written as cards by the Worker.

**Blog banners:** the **Blog** tab has a banner slideshow (up to four images) for the Restoration Blog page and one for each section, edited independently. Each blog page shows the same floating toolbar as Home and Shop over its own banner (the same size as the homepage and shop banners) with the page title on it (the section name, or Restoration Blog); the heading and intro paragraph that used to sit below the banner are gone, and individual posts use the continuous toolbar bar. A page with no image of its own shows its section picture (or the site banner for the Restoration Blog page).

**Request page:** it has no banner. Its pictures (up to four, chosen under **Background images** on the **Request** tab) fill the window behind the page and crossfade like the banners, while the form sits on a translucent black panel. The navigation is the same floating bar as Home and Shop; it keeps its place at the top and turns solid once the page scrolls. With no image of its own the page shows the site banner.

**Request form fields:** Name, Email, Phone (optional), Location (city, state or country: it decides shipping or drop-off), Unit Model Number, *What are you looking for?* (Not sure yet / Full restoration / A specific repair), *How will the unit reach me?* (Not sure yet / I'll ship it / I'd like to drop it off) and Description of unit. Formspree emails every field by its name (`name`, `email`, `phone`, `location`, `unit_model`, `service`, `delivery`, `description`). The fields are set in `renderRequest` in `shared/site-render.mjs`, not on the Request tab. Around them: a link to **How it works** under the intro, a note under the description that photos are welcome by email once you reply (the free Formspree plan takes no files), and a line under the button that the details are only used to reply, linking the **Privacy policy**.

**Homepage banner buttons:** under the banner title, **Request a Restoration** (the main action, in the accent colour, using the Request page title) and **Visit the Shop**. They are set in `renderHome`. A blank line in a homepage row's description starts a new paragraph, as on the About cards.

**About page:** no banner. Each section on the **About** tab is a full-width card like the homepage rows (its picture beside the text, alternating sides, fading in as you scroll); a card without a picture shows its text centered. The first card's heading is the page heading. The navigation is the homepage's floating bar, kept at the top on a solid strip. (The old separate *Bio* field is gone: content that still has one shows it as the first card.)

**Pages tab:** two text pages, **How it works** (`/how-it-works`) and **Privacy policy** (`/privacy`), each a title, an intro and sections of a heading and text. In the text a blank line starts a new paragraph and lines that start with "- " make a list. Each page ends with the contact email; How it works also ends with the Request a Restoration block. They start with drafted text (in `shared/site-pages.mjs`) until first saved; after that the saved text is used, an emptied section list included. The privacy policy's intro carries a *Last updated* date: change it when you change the policy. To put either page in the menu as well, add it on the **Global** tab (`how-it-works.html` or `privacy.html`).

**Footer:** every public page ends with the same footer: the site name with the homepage subtitle under it, the menu (one column for the plain links and one per dropdown), the contact email and a Request a Restoration button, and on the bottom line the copyright, a link to the Bozak Archive and links to the **Pages** tab's pages. It is built from the **Global** and **Homepage** tabs, so renaming the site, changing the menu or the contact email updates it everywhere on the next build. The admin page has none.

**Shop listings:** each listing page uses the same navigation bar as the blog posts, and shows one large photo with a row of thumbnails under it (selecting a thumbnail swaps the photo; selecting the photo enlarges it and steps through all of them). The name, price and buttons follow straight after (above the description), so on a phone they are on the first screen. With a PayPal link (Shop Builder) and the item available, the buttons are **Buy with PayPal** and **Ask a question** (email); otherwise **Inquire about this item**. See `SHOP.md`.

**Phone menu:** below 900 px wide (phones, and tablets held upright) the navigation folds behind a menu button beside the site name; it opens as a full-width list with the blog sections under their heading. The button is added by `nav.js`, so without JavaScript the bar is simply shown as before.

**Visitor statistics:** Cloudflare Web Analytics (free, no cookies, no personal data). In the Cloudflare dashboard open **Web Analytics**, choose **Add a site**, enter the site's hostname (the address visitors use, without `https://`), then open **Manage site** and copy the snippet. Paste the token, or the whole snippet, into **Visitor statistics token** on the **Global** tab and save. Every public page then loads Cloudflare's beacon after the footer, and visits appear on the Web Analytics page within a few minutes. The admin is never counted. Leaving the field empty removes the script from every page on the next build. If the site moves to a new domain, add the new hostname in Web Analytics as well.

**Galleries:** in the Post Builder, the **Gallery** button places 2 to 4 photos side by side as a grid (choose *2 per row* or *4 in a row* first). A lone last photo in a 2-per-row grid spans the full width, and 4-in-a-row becomes 2 per row on phones. Visitors click any photo to enlarge it, then step through the set with the arrows or the left/right keys. Gallery photos are kept to about 1600 px so a post with several galleries stays under the 5 MB limit.

**Alt text:** a photo just added to a post (or the first photo of a new gallery) is selected with the cursor in its **Alt text** box: a short description such as "Power supply after recapping", which screen readers say aloud and search engines read. Select any photo later to change it. **Publish post** asks first when any photo has none; Cancel goes back to add it.

**Share tags and canonical links:** every public page carries a canonical link to its address on `https://martinaudiolab.com` (so search engines index one copy) and share tags, so a link pasted into Facebook, a text message or Slack shows the page title, its description and a picture: the page's banner, else its first photo (a post's or a listing's), else the homepage banner. Posts are marked as articles. The build adds them between `<!--meta-->` markers and refreshes them every run; the admin and 404 pages get none. Give each post a summary: it becomes the description under the shared link.

**Skip to content:** every public page starts with a "Skip to content" link, hidden until a keyboard user presses Tab, that jumps past the navigation. The build adds it (`applySkipLink` in `shared/site-nav.mjs`) with an empty marker right after the header as its target, so `<main>` keeps its plain tag. The 404 page has none: its `<base href="/">` would send the link to the homepage.

Every image field in the admin accepts HEIC/HEIF photos (for example straight from an iPhone). They are converted to JPEG in the browser before upload, using the `heic2any` library from the jsDelivr CDN, which is downloaded only the first time a HEIC photo is chosen.

## Where the content lives
- `site-data/site-content.json`: the single source of truth for everything on the tabs except the shop title and introduction.
- `shop-data/items.json`: the shop. The **Shop** tab edits its `shop.title` and `shop.intro`; products are still managed in the **Shop Builder** tab.

| Tab | Keys |
| --- | --- |
| Global | `site_name`, `contact_email`, `analytics_token` (Cloudflare Web Analytics; empty for none), `nav_items` (with `children` for dropdowns) |
| Homepage | `homepage.hero.{slides[],title,subtitle}` (up to 4 slides, each `{image, alt}`), `homepage.categories[]`, `homepage.product_carousel.{enabled,heading,view_all_link}`, `homepage.trust_line` |
| Shop page | `shop_hero.slides[]` (its own set of up to 4 slides, separate from the homepage), plus the shop title and intro from `shop-data/items.json` |
| Request | `request_background.slides[]` (up to 4 slides, each `{image, alt}`), `request.{title,intro,form_action,subject,success_message}` |
| About | `about.title`, `about.sections[]` (each card `{heading, body, image}`), `about.contact.{heading,email}`, `about.location`, `about.response_time` |
| Pages | `pages.how_it_works` and `pages.privacy`, each `{title, intro, sections[]}` (each section `{heading, body}`, up to 20) |
| Bozak Archive | `bozak.{title, intro, crossovers_intro, drivers_intro}`, `bozak.crossovers` (each crossover model's text) and `bozak.versions` (each driver version's text), by their keys in `site-data/bozak.json`. The archive's documents are not edited here: see `BOZAK.md` |

Notes:
- `trust_line`, `location` and `response_time` are empty until you fill them in, and are hidden while empty.
- In `secondary_contact_text`, `{email}` is replaced by the contact address as a link.
- Images chosen in the admin are resized in the browser and stored in `site/images/site/`. The previous image is removed when nothing uses it any more.

## How the site is rendered
There is no server and no database. `node build/build-site.mjs` turns the JSON into pages:

- generates `index.html`, `request.html`, `about.html`, `how-it-works.html`, `privacy.html` and everything under `shop/`;
- applies the site name and navigation to every other page (posts, section indexes, 404, the builder pages).

The deploy workflow runs that script before publishing, so the live site always matches the JSON. The admin also writes the pages it directly affects into the same commit. To preview locally, run the script from the repository root.

Because those pages are generated, edit them through `/admin` (or the JSON), not by hand: a hand edit to `index.html`, `request.html`, `about.html`, `how-it-works.html` or `privacy.html` is replaced on the next build.

## After pulling this change
Redeploy the publisher Worker from `publisher/` so it knows the new endpoints:

```powershell
npx wrangler deploy --config wrangler.toml
```

## Setup and deployment

One-time setup that connects the admin panel to GitHub. Most of it is already done for this site; keep it here for rebuilding or moving the site.

### How the pieces fit
- **Website Worker** (`martinaudiolab-main`, root `wrangler.jsonc`): serves everything in `site/` at **https://martinaudiolab.com**. GitHub Actions deploys it on every push. Its workers.dev and preview addresses are turned off in `wrangler.jsonc`, so the domain is the only copy; the admin is at `https://martinaudiolab.com/admin/`.
- **Publisher Worker** (`martin-audio-labs-publisher`, `publisher/wrangler.toml`): the API behind `/admin`. It signs you in through a GitHub App and commits changes to `main`. It is deployed by hand and is **not** part of the Actions workflow.
- **KV namespace `PUBLISHER_SESSIONS`**: short-lived sign-in sessions. No entries need to be added by hand.
- **GitHub App**: lets the publisher sign administrators in and write to the repository.

### 1. Website address
The domain `martinaudiolab.com` is registered at Porkbun with Cloudflare's nameservers, so Cloudflare runs its DNS. In Cloudflare:
- **Workers & Pages > martinaudiolab-main > Domains:** `martinaudiolab.com` is a custom domain (Cloudflare made its DNS record and certificate). It is added in the dashboard, not in `wrangler.jsonc`; deploys leave it alone.
- **martinaudiolab.com > Rules > Redirect Rules:** *WWW to root* sends `www.martinaudiolab.com` (hostname equals) to `concat("https://martinaudiolab.com", http.request.uri.path)` with a 301, keeping the query string. `www` has a proxied placeholder A record (`192.0.2.1`) only so the rule sees its traffic; do not add `www` as a custom domain.
- **martinaudiolab.com > SSL/TLS > Edge Certificates:** *Always Use HTTPS* is on.

The address also lives in two files. `PUBLIC_SITE_URL` in `shared/site-urls.mjs` gives every page its canonical link and share tags (`shared/site-head.mjs`) and the sitemap its addresses. `SITE_ORIGIN` in `publisher/wrangler.toml` (both the default block and `[env.testing]`) must be the exact address the site is served from: an origin only, with no path and no trailing slash, for example `https://example.com`. The Worker rejects admin requests from any other origin. If the site moves to a new domain, change both, push, and redeploy the publisher.

### 2. KV namespace
1. In the Cloudflare dashboard open **Workers & Pages > Workers KV** and look for `PUBLISHER_SESSIONS`.
2. If it exists, check its Namespace ID matches the production `id` in `publisher/wrangler.toml`. If so, do not create another.
3. If it is missing, create it, copy its Namespace ID and replace only the production `id`.

### 3. GitHub App
1. In the `martinaudiolab` account settings open **Developer settings > GitHub Apps** and choose **New GitHub App**.
2. Set repository permission **Contents** to **Read and write**. Install it on `martinaudiolab/martinaudiolab` only.
3. Copy the Client ID into `GITHUB_CLIENT_ID` in `publisher/wrangler.toml` if it differs.
4. Generate a client secret and keep it private. It is entered into Wrangler below and never goes in a file.
5. Set the callback URL (after the Worker is deployed) to the publisher URL plus `/auth/callback`, for example `https://martin-audio-labs-publisher.<account>.workers.dev/auth/callback`. The Worker root is not the callback.

### 4. Deploy the publisher
From the `publisher` folder:

```powershell
npx wrangler login
npx wrangler secret put GITHUB_CLIENT_SECRET
npx wrangler deploy --config wrangler.toml
```

Always pass `--config wrangler.toml`. Without it Wrangler can pick up the root `wrangler.jsonc` and redeploy the website Worker instead. Redeploy the publisher whenever `publisher/worker.js`, the shared `shared/*.mjs` modules it imports, or `publisher/wrangler.toml` change.

To check it, open `<publisher URL>/auth/start`. It should redirect to GitHub (HTTP 302). A 404 means it is not deployed at that address.

### 5. Connect the admin page
`site/admin/index.html` has a `publisher-api-url` meta tag. It must be the publisher URL Wrangler printed, with no trailing slash. The same address is listed in the admin's `connect-src` in `site/_headers` (the admin's content security policy); if the publisher URL changes, change it there too, or the admin cannot reach it (a test checks they match).

### 6. Automatic site deploys
The workflow `.github/workflows/deploy-site.yml` runs on pushes that touch `site/`, `site-data/`, `shop-data/`, `build/` or `shared/`. It runs `node build/build-site.mjs` and then deploys the website Worker. Add two repository secrets under **Settings > Secrets and variables > Actions**:

- `CLOUDFLARE_API_TOKEN`: an account API token from the **Edit Cloudflare Workers** template. Leave **Client IP Address Filtering** empty; GitHub's runners use changing addresses and a filter causes Cloudflare error 9109.
- `CLOUDFLARE_ACCOUNT_ID`: shown on the Cloudflare account overview page.

Check results on the repository's **Actions** tab. **Run workflow** deploys manually.

### Optional: test without touching the live site
The `testing` environment publishes to a `post-builder-test` branch instead of `main` and allows non-admin writers. Give it its own test GitHub App and KV namespace, fill in the `[env.testing]` placeholders, create the branch, then:

```powershell
npx wrangler secret put GITHUB_CLIENT_SECRET --env testing
npx wrangler deploy --config wrangler.toml --env testing
```

Never point the test Worker at `main`, and keep `ALLOW_NON_ADMIN_PUBLISHING = "false"` in production.

## Development notes

- **Build:** `node build/build-site.mjs` regenerates the pages from `site-data/` and `shop-data/`, applies the site name and navigation to every page, adds each page's canonical link and share tags, and writes `site/robots.txt` and `site/sitemap.xml` for `PUBLIC_SITE_URL`. The `SITE_URL` environment variable overrides that address (the tests use it; an empty value means no sitemap). Nothing needs setting in GitHub.
- **Tests:** `cd tests && npm install && npm test` runs the browser-side and Worker test suites (one file per area, `*.test.mjs`; pinned data in `tests/fixtures`). The *Tests* workflow runs them on pull requests and on pushes that change code (`site/assets`, `site/admin`, `_headers`, `_redirects`, `build`, `shared`, `publisher`, `tests`), separately from the deploy. Admin publishes never touch those paths, so saving content in `/admin` neither waits on the tests nor sets them off.
- **Caching:** `site/_headers` keeps caching deliberately light. Pictures, pages, data, the stylesheet and the scripts are all re-checked with the server every time (the browser keeps a copy and the server just answers "unchanged"), so nothing can be stuck in a visitor's cache. The stylesheet and scripts used to be cached for ten minutes; after an update that served new pages with the previous stylesheet, so new parts of a page showed unstyled until the copy expired. Long-lived "immutable" picture caching was removed after banner pictures occasionally failed to appear. A test guards that nothing is made immutable or long-lived.
- **Security headers:** `site/_headers` gives every response `nosniff`, no framing by other sites (`X-Frame-Options: DENY` and `frame-ancestors 'none'`), a referrer limited to the site's address, and a content security policy: scripts only from the site itself (there are no inline scripts, and none should be added), pictures from the site or any https address, and the request form may only send to Formspree. `/admin/*` drops that policy (`! Content-Security-Policy`) and sets its own, which also allows the publisher Worker and jsDelivr, plus `'unsafe-eval'` and blob workers that the HEIC decoder needs. A new outside service (a font, an analytics script, a form provider) must be added to the policy or the browser blocks it.
- **HEIC converter:** `site/admin/heic.js` loads `heic-to` from jsDelivr at an exact version with an integrity hash (checked against the npm package), so the browser refuses any changed copy. To change the version, update the address and recompute the hash: `openssl dgst -sha384 -binary heic-to.js | openssl base64 -A`.
- **404 page:** `wrangler.jsonc` serves `site/404.html` for any missing address; the page uses `<base href="/">` so its styles and links work from any depth.
- **Blog sections:** the list of sections lives in `shared/sections.mjs` (key, folder, name, homepage description, picture). The navigation defaults, homepage rows, publisher Worker, build, sitemap and the admin dropdowns all read it. To add a section: add it there, copy an existing `site/<folder>/index.html` for the new folder, then rebuild and redeploy the Worker.
- **Restoration Blog page:** `site/blog/index.html` is generated by the build from the section pages (newest first across all sections). Post pages get a breadcrumb and older/newer links at build time, so they stay correct as posts are published or deleted.

## Where things are

| Path | What it is |
| --- | --- |
| `site/` | The deployed website (Cloudflare serves this folder). |
| `site/assets/css/style.css`, `site/assets/js/` | The stylesheet and the scripts visitors load. |
| `site/admin/` | The admin panel (`index.html` plus its scripts), served at `/admin/`. |
| `site/images/` | Pictures: defaults at the root, `site/` (admin uploads), `shop/`, `posts/`. Paths are saved in the data files and in published pages, so the folder names are part of the content. |
| `site/stereo/`, `radio/`, `test-equipment/`, `blog/`, `shop/` | Section pages and posts (published from the admin), the generated blog landing page, and the generated shop. |
| `site-data/`, `shop-data/` | The editable content (JSON). `site-data/bozak.json` is the Bozak archive's catalog. |
| `site/bozak/`, `site/images/bozak/`, `scripts/import-bozak.py` | The Bozak archive: its documents, covers and generated pages, and the script that imports them (see `BOZAK.md`). |
| `site/assets/vendor/pdfjs/` | PDF.js, the archive's PDF reader (see the README there). |
| `build/` | The build scripts (`build-site.mjs`, `build-shop.mjs`). |
| `shared/` | Pure modules used by both the build and the Worker (`sections.mjs` is the sections list, `site-urls.mjs` the address helpers). |
| `publisher/worker.js`, `publisher/src/` | The publisher Worker: `worker.js` routes requests; `src/` has `auth`, `content`, `shop`, `posts`, `github`, `repo`, `http`, `sanitize` and `uploads`. |
| `tests/` | Test suites. |

Addresses on the site are root-absolute (`/assets/css/style.css`, `/shop/`, `/stereo/some-post`), so a page can be generated at any depth without working out `../`. The helpers are in `shared/site-urls.mjs`; `tests/site-links.test.mjs` checks that every link and file reference on the built site resolves.
