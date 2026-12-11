(function () {
  "use strict";

  var statusLine = document.getElementById("status");
  var apiUrl = document.querySelector('meta[name="publisher-api-url"]').content.trim().replace(/\/+$/, "");
  var session = null;
  var content = null;           // the site content being edited
  var shop = { title: "", intro: "" };
  var contentSha = "";
  var shopSha = "";
  var pending = {};             // new image path -> { dataUrl, uploaded }
  var dirty = false;
  var sessionListeners = [];
  // The Shop Builder and Post Builder tabs share this sign-in instead of having their own.
  window.AdminShell = {
    api: api,
    onSession: function (listener) {
      sessionListeners.push(listener);
      if (session) listener(session);
    },
    expired: function (message) { signedOut(message); }
  };
  var CONTENT_TABS = ["global", "homepage", "request", "about", "shop", "blog"];

  function notifySession() {
    sessionListeners.forEach(function (listener) { listener(session); });
  }

  function $(id) { return document.getElementById(id); }
  function say(message) { statusLine.textContent = message || ""; }

  function el(tag, props, children) {
    var node = document.createElement(tag);
    Object.keys(props || {}).forEach(function (key) {
      if (key === "text") node.textContent = props[key];
      else if (key === "class") node.className = props[key];
      else node.setAttribute(key, props[key]);
    });
    (children || []).forEach(function (child) { if (child) node.appendChild(child); });
    return node;
  }

  // ---- API ----------------------------------------------------------------

  async function api(path, options) {
    var request = Object.assign({}, options || {});
    request.headers = Object.assign({ Accept: "application/json" }, request.headers || {});
    if (session) request.headers.Authorization = "Bearer " + session;
    if (request.body && typeof request.body !== "string") {
      request.headers["Content-Type"] = "application/json";
      request.body = JSON.stringify(request.body);
    }
    var response = await fetch(apiUrl + path, request);
    var result = await response.json().catch(function () { return {}; });
    if (!response.ok) {
      var error = new Error(result.error || "The publisher returned HTTP " + response.status + ".");
      error.status = response.status;
      throw error;
    }
    return result;
  }

  function setConnected(connected, message) {
    $("github-status").textContent = message;
    $("github-connect").hidden = connected;
    $("github-disconnect").hidden = !connected;
    $("admin-app").hidden = !connected;
  }

  function signedOut(message) {
    session = null;
    content = null;
    setConnected(false, "GitHub sign-in required");
    notifySession();
    if (message) say(message);
  }

  function showTab(name) {
    var found = false;
    document.querySelectorAll(".tab").forEach(function (tab) {
      var on = tab.dataset.tab === name;
      found = found || on;
      tab.classList.toggle("on", on);
      tab.setAttribute("aria-selected", String(on));
    });
    if (!found) return;
    document.querySelectorAll(".admin-panel").forEach(function (panel) {
      panel.hidden = panel.dataset.panel !== name;
    });
    document.querySelector(".admin-save").hidden = CONTENT_TABS.indexOf(name) === -1;
    try { sessionStorage.setItem("admin-tab", name); } catch (error) { }
    document.dispatchEvent(new CustomEvent("admin:tab", { detail: name }));
  }

  // ---- Data paths ---------------------------------------------------------

  function getPath(object, path) {
    return path.split(".").reduce(function (value, key) { return value == null ? undefined : value[key]; }, object);
  }

  function setPath(object, path, value) {
    var keys = path.split(".");
    var last = keys.pop();
    var target = keys.reduce(function (node, key) {
      if (typeof node[key] !== "object" || node[key] === null) node[key] = {};
      return node[key];
    }, object);
    target[last] = value;
  }

  function markDirty() {
    if (dirty) return;
    dirty = true;
    $("save").disabled = false;
    $("dirty-note").textContent = "You have unsaved changes.";
  }

  function markClean() {
    dirty = false;
    $("save").disabled = true;
    $("dirty-note").textContent = "Everything shown here is live.";
  }

  // ---- Simple bound fields ------------------------------------------------

  function fillFields() {
    document.querySelectorAll("[data-path]").forEach(function (input) {
      var value = getPath(content, input.dataset.path);
      if (input.type === "checkbox") input.checked = value === true;
      else if (input.dataset.list === "lines") input.value = Array.isArray(value) ? value.join("\n") : "";
      else input.value = value == null ? "" : String(value);
    });
    $("s-title").value = shop.title || "";
    $("s-intro").value = shop.intro || "";
  }

  function bindFields() {
    document.querySelectorAll("[data-path]").forEach(function (input) {
      var handler = function () {
        var value;
        if (input.type === "checkbox") value = input.checked;
        else if (input.dataset.list === "lines") value = input.value.split("\n").map(function (line) { return line.trim(); }).filter(Boolean);
        else value = input.value;
        setPath(content, input.dataset.path, value);
        markDirty();
      };
      input.addEventListener(input.type === "checkbox" || input.tagName === "SELECT" ? "change" : "input", handler);
    });
    document.querySelectorAll("[data-shop]").forEach(function (input) {
      input.addEventListener("input", function () {
        shop[input.dataset.shop] = input.value;
        markDirty();
      });
    });
  }

  // ---- Images -------------------------------------------------------------

  /** A picture's address for display on this page (the admin lives one folder down, so site paths get a leading slash). */
  function imageSrc(path) {
    if (pending[path]) return pending[path].dataUrl;
    return /^(https?:|data:|blob:|\/)/.test(path) ? path : "/" + path;
  }

  function resizeImage(file, maxSide) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file);
      var image = new Image();
      image.onload = function () {
        URL.revokeObjectURL(url);
        var scale = Math.min(1, maxSide / Math.max(image.naturalWidth, image.naturalHeight));
        var canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
        var context = canvas.getContext("2d");
        context.fillStyle = "#ffffff";
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        resolve({ dataUrl: canvas.toDataURL("image/jpeg", 0.85) });
      };
      image.onerror = function () { URL.revokeObjectURL(url); reject(new Error(file.name + " could not be read as an image.")); };
      image.src = url;
    });
  }

  function base64Of(photo) { return photo.dataUrl.slice(photo.dataUrl.indexOf(",") + 1); }

  async function pickImage(file, kind, maxSide) {
    // HEIC photos are converted straight to the final size, so a huge photo is only decoded once
    if (window.HeicSupport) file = await window.HeicSupport.prepare(file, { maxSide: maxSide });
    var photo = await resizeImage(file, maxSide);
    if (base64Of(photo).length * 0.75 > 3000000) throw new Error("That image is too large even after resizing. Try a smaller one.");
    var path = "images/site/" + kind + "-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 6) + ".jpg";
    pending[path] = photo;
    return path;
  }

  /** Every object in the content that holds one of the editable image paths. */
  function imageEntries() {
    var blog = Object.keys(content.blog_hero || {}).reduce(function (all, key) { return all.concat(content.blog_hero[key].slides); }, []);
    return [].concat(content.homepage.hero.slides, content.shop_hero.slides, content.request_background.slides, blog, content.homepage.categories, content.about.sections);
  }

  function referencedImages() {
    var used = {};
    imageEntries().forEach(function (entry) { if (entry.image) used[entry.image] = true; });
    return used;
  }

  /** Drops unsaved pictures that nothing refers to any more (replaced or removed), freeing their memory. */
  function releaseUnusedImages() {
    var used = referencedImages();
    Object.keys(pending).forEach(function (path) { if (!used[path]) delete pending[path]; });
  }

  var HERO_SLOTS = 4;
  // every image picker accepts HEIC/HEIF (converted to JPEG in the browser by heic.js)
  var IMAGE_TYPES = "image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif";

  /** Redraws the slideshow slots; pass "hero", "shop" or "request" to redraw just that slideshow. */
  function renderHeroSlots(only) {
    var pools = [["hero-slots", content.homepage.hero.slides, "hero"], ["shop-hero-slots", content.shop_hero.slides, "shop"],
      ["request-bg-slots", content.request_background.slides, "request"]];
    document.querySelectorAll("[data-blog-hero]").forEach(function (holder) {
      var key = holder.getAttribute("data-blog-hero");
      if (content.blog_hero[key]) pools.push([holder, content.blog_hero[key].slides, "blog:" + key]);
    });
    pools.forEach(function (pool) {
      if (only && only !== pool[2]) return;
      var holder = typeof pool[0] === "string" ? $(pool[0]) : pool[0];
      holder.replaceChildren();
      for (var index = 0; index < HERO_SLOTS; index++) holder.appendChild(heroSlot(pool[1], index, pool[2]));
    });
  }

  function heroSlot(slides, index, kind) {
    var slide = slides[index] || null;
    var number = index + 1;
    var row = el("div", { class: "ae-row ae-cat" });
    var thumb = slide
      ? el("img", { class: "ae-thumb", alt: "", src: imageSrc(slide.image) })
      : el("div", { class: "ae-thumb ae-empty", text: "Empty" });

    var file = el("input", { type: "file", accept: IMAGE_TYPES, hidden: "" });
    var pick = smallButton(slide ? "Replace image" : "Choose image", "Choose image for slideshow slot " + number, function () { file.click(); });
    file.addEventListener("change", async function () {
      var chosen = file.files[0];
      file.value = "";
      if (!chosen) return;
      try {
        var prefix = kind === "shop" ? "shophero" : kind === "request" ? "requestbg" : kind.indexOf("blog:") === 0 ? "bloghero" : "hero";
        var path = await pickImage(chosen, prefix, 2000);
        if (slide) slide.image = path;
        else slides.push({ image: path, alt: "" });
        releaseUnusedImages();
        markDirty();
        renderHeroSlots(kind);
      } catch (error) { say(error.message); }
    });

    var alt = textInput(slide ? slide.alt : "", "Alt text (optional)", "Alt text for slideshow slot " + number, function (value) {
      if (slide) slide.alt = value;
    });
    alt.disabled = !slide;

    var remove = smallButton("Remove image", "Remove slideshow image " + number, function () {
      slides.splice(index, 1);
      releaseUnusedImages();
      markDirty();
      renderHeroSlots(kind);
    }, !slide || slides.length < 2);
    if (slide && slides.length < 2) remove.title = "The slideshow needs at least one image.";

    row.append(thumb, el("div", { class: "ae-fields" }, [el("strong", { text: "Slot " + number }), alt]), el("div", { class: "sb-actions" }, [pick, file, remove]));
    return row;
  }

  // ---- Navigation editor --------------------------------------------------

  function textInput(value, placeholder, label, onInput, list) {
    var input = el("input", { type: "text", placeholder: placeholder, "aria-label": label, maxlength: "200" });
    if (list) input.setAttribute("list", list);
    input.value = value || "";
    input.addEventListener("input", function () { onInput(input.value); markDirty(); });
    return input;
  }

  function smallButton(label, aria, handler, disabled) {
    var button = el("button", { class: "btn alt", type: "button", text: label, "aria-label": aria });
    button.disabled = Boolean(disabled);
    button.addEventListener("click", handler);
    return button;
  }

  function move(list, index, delta) {
    var target = index + delta;
    if (target < 0 || target >= list.length) return false;
    list.splice(target, 0, list.splice(index, 1)[0]);
    return true;
  }

  function renderNav() {
    var holder = $("nav-editor");
    holder.replaceChildren();
    var items = content.nav_items;
    items.forEach(function (item, index) {
      var isMenu = Array.isArray(item.children);
      var row = el("div", { class: "ae-row" });
      var main = el("div", { class: "ae-line" });
      main.appendChild(textInput(item.label, "Label", "Menu item label", function (v) { item.label = v; }));
      if (!isMenu) main.appendChild(textInput(item.href, "Page or address", "Menu item address", function (v) { item.href = v; }, "page-list"));
      else main.appendChild(el("span", { class: "hint", text: "Dropdown menu" }));
      var actions = el("div", { class: "sb-actions" }, [
        smallButton("Up", "Move up", function () { if (move(items, index, -1)) { markDirty(); renderNav(); } }, index === 0),
        smallButton("Down", "Move down", function () { if (move(items, index, 1)) { markDirty(); renderNav(); } }, index === items.length - 1),
        smallButton("Remove", "Remove menu item", function () { items.splice(index, 1); markDirty(); renderNav(); })
      ]);
      if (!isMenu) actions.insertBefore(smallButton("Make dropdown", "Turn into a dropdown", function () {
        item.children = [{ label: item.label, href: item.href || "index.html" }];
        delete item.href;
        markDirty(); renderNav();
      }), actions.firstChild);
      main.appendChild(actions);
      row.appendChild(main);
      if (isMenu) {
        var sub = el("div", { class: "ae-sub" });
        item.children.forEach(function (child, childIndex) {
          var line = el("div", { class: "ae-line" });
          line.appendChild(textInput(child.label, "Label", "Sub-item label", function (v) { child.label = v; }));
          line.appendChild(textInput(child.href, "Page or address", "Sub-item address", function (v) { child.href = v; }, "page-list"));
          line.appendChild(el("div", { class: "sb-actions" }, [
            smallButton("Up", "Move up", function () { if (move(item.children, childIndex, -1)) { markDirty(); renderNav(); } }, childIndex === 0),
            smallButton("Down", "Move down", function () { if (move(item.children, childIndex, 1)) { markDirty(); renderNav(); } }, childIndex === item.children.length - 1),
            smallButton("Remove", "Remove sub-item", function () { item.children.splice(childIndex, 1); markDirty(); renderNav(); })
          ]));
          sub.appendChild(line);
        });
        sub.appendChild(smallButton("Add sub-item", "Add a sub-item", function () {
          item.children.push({ label: "", href: "" });
          markDirty(); renderNav();
        }));
        row.appendChild(sub);
      }
      holder.appendChild(row);
    });
  }

  // ---- Categories editor --------------------------------------------------

  function renderCategories() {
    var holder = $("category-editor");
    holder.replaceChildren();
    content.homepage.categories.forEach(function (category, index) {
      var thumb = category.image
        ? el("img", { class: "ae-thumb", alt: "", src: imageSrc(category.image) })
        : el("div", { class: "ae-thumb ae-empty", text: "No image" });
      var file = el("input", { type: "file", accept: IMAGE_TYPES, hidden: "" });
      var pick = smallButton(category.image ? "Replace image" : "Choose image", "Choose image for " + (category.label || "category"), function () { file.click(); });
      file.addEventListener("change", async function () {
        var chosen = file.files[0];
        file.value = "";
        if (!chosen) return;
        try {
          category.image = await pickImage(chosen, "category", 1800);
          releaseUnusedImages();
          markDirty();
          renderCategories();
        } catch (error) { say(error.message); }
      });
      var remove = smallButton("Remove image", "Remove image for " + (category.label || "category"), function () {
        category.image = "";
        releaseUnusedImages();
        markDirty();
        renderCategories();
      }, !category.image);
      var description = el("textarea", { rows: "3", maxlength: "400", "aria-label": "Description for " + (category.label || "category"), placeholder: "Description" });
      description.value = category.description || "";
      description.addEventListener("input", function () { category.description = description.value; markDirty(); });
      var fields = el("div", { class: "ae-fields" }, [
        textInput(category.label, "Heading", "Category heading", function (v) { category.label = v; }),
        description,
        textInput(category.cta_label, "Button label (default: See the work)", "Category button label", function (v) { category.cta_label = v; }),
        textInput(category.href, "Button link (e.g. stereo/index.html)", "Category button link", function (v) { category.href = v; }, "page-list")
      ]);
      holder.appendChild(el("div", { class: "ae-row ae-cat" }, [thumb, fields, el("div", { class: "sb-actions" }, [pick, file, remove])]));
    });
  }

  // ---- About sections editor ----------------------------------------------

  function renderSections() {
    var holder = $("section-editor");
    holder.replaceChildren();
    var sections = content.about.sections;
    sections.forEach(function (section, index) {
      var heading = textInput(section.heading, "Heading", "Section heading", function (v) { section.heading = v; });
      var body = el("textarea", { rows: "9", "aria-label": "Section text", placeholder: "Text. Leave a blank line between paragraphs." });
      body.value = section.body || "";
      body.addEventListener("input", function () { section.body = body.value; markDirty(); });
      var name = section.heading || "section " + (index + 1);
      var thumb = section.image
        ? el("img", { class: "ae-thumb", alt: "", src: imageSrc(section.image) })
        : el("div", { class: "ae-thumb ae-empty", text: "No image" });
      var file = el("input", { type: "file", accept: IMAGE_TYPES, hidden: "" });
      file.addEventListener("change", async function () {
        var chosen = file.files[0];
        file.value = "";
        if (!chosen) return;
        try {
          section.image = await pickImage(chosen, "about", 1800);
          releaseUnusedImages();
          markDirty();
          renderSections();
        } catch (error) { say(error.message); }
      });
      var actions = el("div", { class: "sb-actions" }, [
        smallButton(section.image ? "Replace image" : "Choose image", "Choose image for " + name, function () { file.click(); }), file,
        smallButton("Remove image", "Remove image for " + name, function () {
          section.image = "";
          releaseUnusedImages(); markDirty(); renderSections();
        }, !section.image),
        smallButton("Up", "Move section up", function () { if (move(sections, index, -1)) { markDirty(); renderSections(); } }, index === 0),
        smallButton("Down", "Move section down", function () { if (move(sections, index, 1)) { markDirty(); renderSections(); } }, index === sections.length - 1),
        smallButton("Remove", "Remove section", function () {
          if (!window.confirm("Remove this section?")) return;
          sections.splice(index, 1); markDirty(); renderSections();
        })
      ]);
      holder.appendChild(el("div", { class: "ae-row ae-cat" }, [thumb, el("div", { class: "ae-fields" }, [heading, body]), actions]));
    });
  }

  // ---- Load / save --------------------------------------------------------

  // The Pages tab: each page's sections, a heading and text each (no pictures).
  function renderPageSections() {
    document.querySelectorAll("[data-page-sections]").forEach(function (holder) {
      var page = content.pages[holder.getAttribute("data-page-sections")];
      holder.replaceChildren();
      page.sections.forEach(function (section, index) {
        var name = section.heading || "section " + (index + 1);
        var heading = textInput(section.heading, "Heading", "Heading of " + name, function (v) { section.heading = v; });
        var body = el("textarea", { rows: "6", "aria-label": "Text of " + name, placeholder: "Text. Leave a blank line between paragraphs; start lines with \"- \" for a list." });
        body.value = section.body || "";
        body.addEventListener("input", function () { section.body = body.value; markDirty(); });
        var actions = el("div", { class: "sb-actions" }, [
          smallButton("Up", "Move " + name + " up", function () { if (move(page.sections, index, -1)) { markDirty(); renderPageSections(); } }, index === 0),
          smallButton("Down", "Move " + name + " down", function () { if (move(page.sections, index, 1)) { markDirty(); renderPageSections(); } }, index === page.sections.length - 1),
          smallButton("Remove", "Remove " + name, function () {
            if (!window.confirm("Remove this section?")) return;
            page.sections.splice(index, 1); markDirty(); renderPageSections();
          })
        ]);
        holder.appendChild(el("div", { class: "ae-row ae-page" }, [el("div", { class: "ae-fields" }, [heading, body]), actions]));
      });
    });
  }

  // The Bozak Archive tab: a text for each crossover model on the Crossovers page and each driver version on the
  // Drivers page. The models and versions come from the archive's catalog (the build lists them in
  // /bozak/crossovers.json and /bozak/drivers.json); the texts are kept in the site content.
  var BOZAK_LISTS = [
    { holder: "bozak-models", url: "/bozak/crossovers.json", texts: "crossovers", entries: "models", id: "bz-x-", what: "crossover models" },
    { holder: "bozak-versions", url: "/bozak/drivers.json", texts: "versions", entries: "versions", id: "bz-v-", what: "driver versions" }
  ];
  var bozakFamilies = {};
  var bozakLoading = {};
  // An older publisher Worker does not know the archive's text yet (on load, and in what a save returns).
  function ensureBozak() {
    content.bozak = content.bozak || { title: "The Bozak Archive", intro: "", crossovers_intro: "", drivers_intro: "", crossovers: {}, versions: {} };
    BOZAK_LISTS.forEach(function (list) {
      if (!content.bozak[list.texts] || typeof content.bozak[list.texts] !== "object") content.bozak[list.texts] = {};
    });
  }

  function renderBozakTexts() {
    BOZAK_LISTS.forEach(renderBozakList);
  }

  function renderBozakList(list) {
    var holder = $(list.holder);
    if (!holder) return;
    var families = bozakFamilies[list.url];
    if (!families) {
      if (bozakLoading[list.url]) return;
      bozakLoading[list.url] = true;
      fetch(list.url, { cache: "no-store" })
        .then(function (response) { if (!response.ok) throw new Error("HTTP " + response.status); return response.json(); })
        .then(function (data) { bozakFamilies[list.url] = Array.isArray(data) ? data : []; renderBozakList(list); })
        .catch(function () { holder.replaceChildren(el("p", { class: "hint", text: "The " + list.what + " could not be loaded. Reload the page to try again." })); })
        .finally(function () { bozakLoading[list.url] = false; });
      return;
    }
    var texts = content.bozak[list.texts];
    holder.replaceChildren();
    families.forEach(function (family) {
      holder.appendChild(el("h4", { class: "bz-admin-family", text: family.title }));
      (family[list.entries] || []).forEach(function (entry) {
        var id = list.id + entry.key;
        var area = el("textarea", { id: id, rows: "5", maxlength: "8000", placeholder: "History and notes on the " + entry.title + "." });
        area.value = texts[entry.key] || "";
        area.addEventListener("input", function () {
          if (area.value.trim()) texts[entry.key] = area.value;
          else delete texts[entry.key];
          markDirty();
        });
        // "(2 documents, 9 photos)"
        var has = [];
        if (entry.documents) has.push(entry.documents === 1 ? "1 document" : entry.documents + " documents");
        if (entry.pictures || !has.length) has.push(!entry.pictures ? "no photos" : entry.pictures === 1 ? "1 photo" : entry.pictures + " photos");
        holder.append(el("label", { for: id, text: entry.title + " (" + has.join(", ") + ")" }), area);
      });
    });
  }

  function render() {
    ensureBozak();
    fillFields();
    renderHeroSlots();
    renderNav();
    renderCategories();
    renderSections();
    renderPageSections();
    renderBozakTexts();
  }

  async function load() {
    say("Loading the site content...");
    var result = await api("/api/content");
    content = result.content;
    // an older publisher Worker does not know the blog banners yet
    content.blog_hero = content.blog_hero || {};
    document.querySelectorAll("[data-blog-hero]").forEach(function (holder) {
      var key = holder.getAttribute("data-blog-hero");
      var entry = content.blog_hero[key];
      if (!entry || !Array.isArray(entry.slides) || !entry.slides.length) content.blog_hero[key] = { slides: [{ image: "images/banner.jpg", alt: "" }] };
    });
    // an older publisher Worker does not know the shop slideshow yet
    if (!content.shop_hero || !Array.isArray(content.shop_hero.slides) || !content.shop_hero.slides.length) content.shop_hero = { slides: [{ image: "images/banner.jpg", alt: "" }] };
    // ...nor the request page background
    if (!content.request_background || !Array.isArray(content.request_background.slides) || !content.request_background.slides.length) content.request_background = { slides: [{ image: "images/banner.jpg", alt: "" }] };
    // ...nor the Pages tab: its pages start empty until the publisher is redeployed
    content.pages = content.pages || {};
    document.querySelectorAll("[data-page-sections]").forEach(function (holder) {
      var key = holder.getAttribute("data-page-sections");
      var page = content.pages[key] = content.pages[key] || { title: "", intro: "", sections: [] };
      if (!Array.isArray(page.sections)) page.sections = [];
    });
    shop = result.shop || { title: "", intro: "" };
    contentSha = result.contentSha || "";
    shopSha = result.shopSha;
    pending = {};
    render();
    markClean();
    say("");
  }

  async function save() {
    var used = referencedImages();
    var images = Object.keys(pending).filter(function (path) { return used[path] && !pending[path].uploaded; })
      .map(function (path) { return { path: path, data: base64Of(pending[path]) }; });
    var button = $("save");
    var app = $("admin-app");
    button.disabled = true;
    app.inert = true;          // no edits while saving: the response replaces the form's contents
    say("Saving" + (images.length ? " (uploading " + images.length + " image" + (images.length === 1 ? "" : "s") + ")" : "") + "...");
    try {
      var result = await api("/api/content/publish", {
        method: "POST",
        body: { contentSha: contentSha, shopSha: shopSha, content: content, shop: shop, images: images }
      });
      contentSha = result.contentSha;
      shopSha = result.shopSha;
      content = result.content;
      shop = result.shop;
      releaseUnusedImages();
      Object.keys(pending).forEach(function (path) { pending[path].uploaded = true; });
      render();
      markClean();
      say("Saved. The website will update after deployment (usually under two minutes).");
    } catch (error) {
      if (error.status === 401 || error.status === 403) signedOut(error.message);
      else { say(error.message || "Could not save."); button.disabled = false; }
    } finally {
      app.inert = false;
    }
  }

  async function resume() {
    var fragment = new URLSearchParams(window.location.hash.slice(1));
    var ticket = fragment.get("ticket");
    var authError = fragment.get("auth_error");
    if (ticket || authError) window.history.replaceState(null, "", window.location.pathname + window.location.search);
    if (authError) {
      say(authError === "not_admin"
        ? "This GitHub account is not an administrator of the repository."
        : "GitHub sign-in failed during " + (fragment.get("stage") || "callback") + ": " + (fragment.get("detail") || "Please try again."));
      return;
    }
    if (!ticket) return;
    say("Finishing GitHub sign-in...");
    try {
      var handoff = await api("/api/session", { method: "POST", body: { ticket: ticket } });
      session = handoff.session;
      var me = await api("/api/me");
      setConnected(true, "Connected (" + me.role + ")");
      notifySession();
      await load();
    } catch (error) {
      signedOut(error.message || "Could not finish GitHub sign-in.");
    }
  }

  // ---- Wiring -------------------------------------------------------------

  $("github-connect").addEventListener("click", function () {
    say("Redirecting to GitHub sign-in...");
    window.location.assign(apiUrl + "/auth/start");
  });
  $("github-disconnect").addEventListener("click", async function () {
    try { if (session) await api("/api/logout", { method: "POST" }); } catch (error) { }
    signedOut("Signed out of GitHub.");
  });
  document.querySelectorAll(".tab").forEach(function (tab) {
    tab.addEventListener("click", function () { showTab(tab.dataset.tab); });
  });
  // in-page links that jump to another tab
  document.querySelectorAll("[data-goto-tab]").forEach(function (link) {
    link.addEventListener("click", function (event) {
      event.preventDefault();
      showTab(link.dataset.gotoTab);
    });
  });
  (function restoreTab() {
    var wanted = window.location.hash.slice(1);
    if (!/^[a-z-]+$/.test(wanted)) {
      try { wanted = sessionStorage.getItem("admin-tab") || ""; } catch (error) { wanted = ""; }
    }
    if (wanted) showTab(wanted);
  })();
  $("add-nav").addEventListener("click", function () {
    if (content.nav_items.length >= 8) { say("The menu can have up to 8 items."); return; }
    content.nav_items.push({ label: "", href: "" });
    markDirty(); renderNav();
  });
  $("add-section").addEventListener("click", function () {
    content.about.sections.push({ heading: "", body: "", image: "" });
    markDirty(); renderSections();
  });
  document.querySelectorAll("[data-add-page-section]").forEach(function (button) {
    button.addEventListener("click", function () {
      var page = content.pages[button.getAttribute("data-add-page-section")];
      if (page.sections.length >= 20) { say("A page can have up to 20 sections."); return; }
      page.sections.push({ heading: "", body: "" });
      markDirty(); renderPageSections();
    });
  });
  $("save").addEventListener("click", save);
  $("discard").addEventListener("click", async function () {
    if (dirty && !window.confirm("Discard all unsaved changes?")) return;
    try { await load(); say("Changes discarded."); }
    catch (error) { say(error.message || "Could not reload the content."); }
  });
  window.addEventListener("beforeunload", function (event) {
    if (dirty) { event.preventDefault(); event.returnValue = ""; }
  });

  bindFields();
  resume();
})();
