// The Bozak archive's PDF reader: shows a document's pages right in the page, with PDF.js (assets/vendor/pdfjs).
// The page arrives with the document's cover linking to the PDF; this replaces it with a reader: a toolbar (page
// number, previous and next, zoom, full screen, download) over the pages, one under the other in a scrolling panel.
// Pages are drawn as they come near the panel's visible part and dropped again once far away, so a long scan
// never holds every page in memory at once (that matters on phones). If anything fails, the cover link stays.
// On phones and short screens (FLOW) the pages are not a panel of their own: they run down the page itself, so one
// swipe scrolls everything and the reader never traps the finger. Full screen is the panel again, filling the window.
const BASE = "/assets/vendor/pdfjs/";
const ZOOMS = [0.5, 0.75, 1, 1.25, 1.5, 2, 3];
const MAX_PIXELS = 12e6;     // one page's canvas, at most (a phone's memory is the limit)
const FLOW = "(max-width: 600px), (max-height: 500px)";

const root = document.querySelector(".bz-viewer[data-pdf]");
if (root) start(root);

function el(tag, attrs, text) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) node.setAttribute(k, v);
  if (text != null) node.textContent = text;
  return node;
}

async function start(root) {
  const url = root.dataset.pdf;
  const title = root.dataset.title || "Document";
  const status = el("p", { class: "bz-status", role: "status" }, "Loading the document…");
  root.appendChild(status);
  const fail = () => {
    root.classList.remove("bz-loading");
    status.textContent = "This document could not be shown here. Select the cover above to open the PDF.";
  };
  root.classList.add("bz-loading");

  let pdf;
  try {
    const pdfjs = await import(BASE + "pdf.min.mjs");
    pdfjs.GlobalWorkerOptions.workerSrc = BASE + "pdf.worker.min.mjs";
    const task = pdfjs.getDocument({
      url, wasmUrl: BASE + "wasm/", iccUrl: BASE + "iccs/", standardFontDataUrl: BASE + "standard_fonts/", enableXfa: false
    });
    task.onProgress = ({ loaded, total }) => {
      if (total) status.textContent = "Loading the document… " + Math.min(100, Math.round(loaded / total * 100)) + "%";
    };
    pdf = await task.promise;
  } catch (error) {
    console.error(error);
    fail();
    return;
  }

  // every page's size, so the whole document is laid out before any page is drawn
  let pages;
  try {
    pages = await Promise.all(Array.from({ length: pdf.numPages }, async (_, i) => {
      const page = await pdf.getPage(i + 1);
      const box = page.getViewport({ scale: 1 });
      return { page, width: box.width, height: box.height, node: null, canvas: null, task: null, drawnAt: 0 };
    }));
  } catch (error) {
    console.error(error);
    fail();
    return;
  }

  // ---- the reader ------------------------------------------------------------------------------------------
  const n = pages.length;
  const reader = el("div", { class: "bz-reader" });
  const bar = el("div", { class: "bz-bar", role: "toolbar", "aria-label": "Document controls" });
  const button = (label, aria, cls) => {
    const b = el("button", { type: "button", "aria-label": aria, class: cls || "" }, label);
    bar.appendChild(b);
    return b;
  };
  const prev = button("‹", "Previous page");
  const number = el("input", { type: "number", min: "1", max: String(n), value: "1", inputmode: "numeric", "aria-label": "Page number" });
  const pageBox = el("span", { class: "bz-pageno" });
  pageBox.append(number, document.createTextNode(" / " + n));
  bar.appendChild(pageBox);
  const next = button("›", "Next page");
  bar.appendChild(el("span", { class: "bz-gap" }));
  const out = button("−", "Zoom out");
  const level = button("100%", "Fit the width", "bz-level");
  const into = button("+", "Zoom in");
  const full = button("Full screen", "Full screen", "bz-full-btn");
  full.setAttribute("aria-pressed", "false");
  const save = el("a", { href: url, download: "", class: "bz-save" }, "Download");
  bar.appendChild(save);

  const panel = el("div", { class: "bz-pages", tabindex: "0", "aria-label": "Pages of " + title });
  pages.forEach((p, i) => {
    p.node = el("div", { class: "bz-page", "data-page": String(i + 1), role: "img", "aria-label": "Page " + (i + 1) + " of " + n });
    panel.appendChild(p.node);
  });
  reader.append(bar, panel);

  let zoom = 1;
  let layoutWidth = 0;

  /**
   * The panel's height: most of the window, set once and again only when the width changes (turning a phone), never
   * while a phone's toolbars come and go as you scroll, so the reader does not grow and shrink under your finger.
   * In full screen it fills the window by itself (CSS).
   */
  let sizedFor = 0;
  function fitHeight(force) {
    if (flow || root.classList.contains("bz-full")) { panel.style.height = ""; sizedFor = 0; return; }
    if (!force && sizedFor === window.innerWidth) return;
    sizedFor = window.innerWidth;
    panel.style.height = Math.max(320, Math.min(1150, Math.round(window.innerHeight * 0.82))) + "px";
  }

  /** Each page's on-screen size: every page as wide as the panel (up to 1000 px) times the zoom. */
  function layout() {
    const avail = Math.max(200, panel.clientWidth - 24);
    layoutWidth = Math.min(avail, 1000) * zoom;
    pages.forEach((p) => {
      p.node.style.width = Math.round(layoutWidth) + "px";
      p.node.style.height = Math.round(layoutWidth * p.height / p.width) + "px";
    });
    level.textContent = Math.round(zoom * 100) + "%";
    out.disabled = zoom <= ZOOMS[0];
    into.disabled = zoom >= ZOOMS[ZOOMS.length - 1];
  }

  /** Draws a page at the current size, sharp on high-density screens, within the memory limit. */
  async function draw(p) {
    const cssWidth = Math.round(layoutWidth);
    if (p.canvas && p.drawnAt === cssWidth) return;
    if (p.task) { p.task.cancel(); p.task = null; }
    const cssHeight = cssWidth * p.height / p.width;
    let ratio = Math.min(window.devicePixelRatio || 1, 2);
    if (cssWidth * cssHeight * ratio * ratio > MAX_PIXELS) ratio = Math.sqrt(MAX_PIXELS / (cssWidth * cssHeight));
    const canvas = el("canvas");
    canvas.width = Math.round(cssWidth * ratio);
    canvas.height = Math.round(cssHeight * ratio);
    const viewport = p.page.getViewport({ scale: canvas.width / p.width });
    p.task = p.page.render({ canvasContext: canvas.getContext("2d"), viewport, background: "#ffffff" });
    try {
      await p.task.promise;
    } catch (error) {
      if (error && error.name === "RenderingCancelledException") return;
      console.error(error);
      return;
    } finally {
      p.task = null;
    }
    if (p.canvas) p.canvas.remove();
    p.canvas = canvas;
    p.drawnAt = cssWidth;
    p.node.appendChild(canvas);
    p.node.classList.add("drawn");
  }

  function drop(p) {
    if (p.task) { p.task.cancel(); p.task = null; }
    if (p.canvas) { p.canvas.width = 0; p.canvas.height = 0; p.canvas.remove(); p.canvas = null; }
    p.drawnAt = 0;
    p.node.classList.remove("drawn");
  }

  // pages within a screen of the visible part (the panel's, or in FLOW the window's) are drawn; past three screens
  // they are dropped
  let near = null;
  let far = null;
  function watch() {
    if (near) { near.disconnect(); far.disconnect(); }
    const root = flow ? null : panel;
    near = new IntersectionObserver((entries) => {
      for (const entry of entries) if (entry.isIntersecting) draw(pages[Number(entry.target.dataset.page) - 1]);
    }, { root, rootMargin: "100% 0px" });
    far = new IntersectionObserver((entries) => {
      for (const entry of entries) if (!entry.isIntersecting) drop(pages[Number(entry.target.dataset.page) - 1]);
    }, { root, rootMargin: "300% 0px" });
    pages.forEach((p) => { near.observe(p.node); far.observe(p.node); });
  }

  // where the reading position is kept: the panel's scroll, or in FLOW the window's, under the fixed site header
  function headerOffset() {
    const header = document.querySelector("header.site");
    if (!header) return 0;
    const position = getComputedStyle(header).position;
    return position === "fixed" || position === "sticky" ? header.getBoundingClientRect().height : 0;
  }
  function scrolled() { return flow ? window.scrollY : panel.scrollTop; }
  function pageTop(i) {
    return flow ? pages[i].node.getBoundingClientRect().top + window.scrollY - headerOffset() : pages[i].node.offsetTop - panel.offsetTop;
  }
  function scrollTo(top) {
    if (flow) window.scrollTo({ top });
    else panel.scrollTop = top;
  }

  /** The page at the top of the panel (in FLOW, at the top of the window). */
  function current() {
    const top = scrolled() + 40;
    let found = 0;
    pages.forEach((p, i) => { if (pageTop(i) <= top) found = i; });
    return found;
  }
  function goTo(index) {
    const i = Math.max(0, Math.min(n - 1, index));
    scrollTo(pageTop(i) - 8);
  }
  function showNumber() {
    const i = current();
    if (document.activeElement !== number) number.value = String(i + 1);
    prev.disabled = i === 0;
    next.disabled = i === n - 1;
  }
  /** Zoom keeps the page in view that was in view. */
  function setZoom(value) {
    const keep = current();
    const offset = scrolled() - pageTop(keep);
    const before = layoutWidth;
    zoom = value;
    layout();
    scrollTo(pageTop(keep) + offset * (layoutWidth / before));
    pages.forEach((p) => { if (p.canvas) draw(p); });
  }

  prev.addEventListener("click", () => goTo(current() - 1));
  next.addEventListener("click", () => goTo(current() + 1));
  number.addEventListener("change", () => goTo(Number(number.value) - 1));
  number.addEventListener("keydown", (event) => { if (event.key === "Enter") goTo(Number(number.value) - 1); });
  out.addEventListener("click", () => setZoom(ZOOMS.filter((z) => z < zoom - 0.001).pop() || zoom));
  into.addEventListener("click", () => setZoom(ZOOMS.find((z) => z > zoom + 0.001) || zoom));
  level.addEventListener("click", () => setZoom(1));
  panel.addEventListener("scroll", showNumber, { passive: true });
  window.addEventListener("scroll", () => { if (flow) showNumber(); }, { passive: true });

  /** FLOW on phones and short screens, except in full screen, where the panel fills the window. */
  const small = window.matchMedia(FLOW);
  let flow = false;
  function setFlow() {
    const on = small.matches && !root.classList.contains("bz-full");
    if (on === flow && near) return false;
    flow = on;
    root.classList.toggle("bz-flow", on);
    watch();
    return true;
  }
  // Full screen: the reader covers the window (works on every phone, unlike the Fullscreen API on iPhones).
  function setFull(on) {
    const keep = current();     // read in the mode being left, before the reader moves
    root.classList.toggle("bz-full", on);
    document.documentElement.classList.toggle("bz-locked", on);
    full.setAttribute("aria-pressed", on ? "true" : "false");
    full.textContent = on ? "Close" : "Full screen";
    full.setAttribute("aria-label", on ? "Close full screen" : "Full screen");
    setFlow();
    fitHeight(true);
    layout();
    goTo(keep);
    if (on) panel.focus({ preventScroll: true });
  }
  full.addEventListener("click", () => setFull(!root.classList.contains("bz-full")));
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && root.classList.contains("bz-full")) setFull(false);
  });

  // the panel's width changes with the window (and the phone turning): lay out again and redraw
  let resizeTimer = 0;
  new ResizeObserver(() => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (setFlow()) fitHeight(true);
      fitHeight(false);
      const before = Math.round(layoutWidth);
      layout();
      if (Math.round(layoutWidth) !== before) pages.forEach((p) => { if (p.canvas) draw(p); });
    }, 120);
  }).observe(panel);

  root.replaceChildren(reader);
  root.classList.remove("bz-loading");
  root.classList.add("bz-ready");
  setFlow();
  fitHeight(true);
  layout();
  showNumber();
}
