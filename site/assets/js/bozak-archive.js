// The Bozak archive's pages. On a phone the archive's menu is one row that scrolls sideways: it starts scrolled to
// the current page's button. A collection page's documents filter by decade, by topic (the Technical Library) and
// by text. Without JavaScript the filters stay hidden and every decade is listed. The decade chosen is kept in the
// address (#1960s), so a filtered list can be linked and the back button returns to it.
(function () {
  "use strict";
  var tabs = document.querySelector(".bz-tabs");
  var here = tabs && tabs.querySelector("a.on");
  if (here && tabs.scrollWidth > tabs.clientWidth) tabs.scrollLeft = here.offsetLeft - tabs.offsetLeft - (tabs.clientWidth - here.offsetWidth) / 2;
  // the row fades out at whichever end has more buttons past the screen's edge, so it reads as scrollable
  if (tabs) {
    var edges = function () {
      var room = tabs.scrollWidth - tabs.clientWidth;
      tabs.classList.toggle("more-left", room > 1 && tabs.scrollLeft > 4);
      tabs.classList.toggle("more-right", room > 1 && tabs.scrollLeft < room - 4);
    };
    tabs.addEventListener("scroll", edges, { passive: true });
    window.addEventListener("resize", edges);
    edges();
  }

  var bar = document.querySelector(".bz-filters");
  if (!bar) return;
  var cards = Array.prototype.slice.call(document.querySelectorAll(".bz-card"));
  var sections = Array.prototype.slice.call(document.querySelectorAll(".bz-decade"));
  var none = document.querySelector(".bz-none");
  var input = bar.querySelector("input[type=search]");
  var state = { decade: "all", topic: "all", text: "" };

  function press(attr, value) {
    bar.querySelectorAll("[" + attr + "]").forEach(function (button) {
      var on = button.getAttribute(attr) === value;
      button.classList.toggle("on", on);
      button.setAttribute("aria-pressed", on ? "true" : "false");
    });
  }

  function apply() {
    var words = state.text.toLowerCase().split(/\s+/).filter(Boolean);
    var shown = 0;
    cards.forEach(function (card) {
      var search = card.getAttribute("data-search") || "";
      var ok = (state.decade === "all" || card.getAttribute("data-decade") === state.decade) &&
        (state.topic === "all" || card.getAttribute("data-topic") === state.topic) &&
        words.every(function (word) { return search.indexOf(word) >= 0 || search.replace(/-/g, "").indexOf(word.replace(/-/g, "")) >= 0; });
      card.hidden = !ok;
      if (ok) shown++;
    });
    // a decade with nothing left to show is hidden, heading and all; the others count what they show
    sections.forEach(function (section) {
      var left = section.querySelectorAll(".bz-card:not([hidden])").length;
      var total = section.querySelectorAll(".bz-card").length;
      var noun = (section.getAttribute("data-noun") || "|").split("|");
      var label = section.querySelector(".bz-decade-count");
      section.hidden = !left;
      if (label) label.textContent = (left < total ? left + " of " + total : String(total)) + " " + (total === 1 ? noun[0] : noun[1]);
    });
    if (none) none.hidden = shown > 0;
    press("data-decade", state.decade);
    press("data-topic", state.topic);
  }

  function fromHash() {
    var hash = decodeURIComponent(window.location.hash.slice(1));
    state.decade = hash && bar.querySelector('[data-decade="' + hash.replace(/"/g, "") + '"]') ? hash : "all";
    apply();
  }

  bar.addEventListener("click", function (event) {
    var button = event.target.closest && event.target.closest("button");
    if (!button) return;
    if (button.hasAttribute("data-decade")) {
      var decade = button.getAttribute("data-decade");
      // the address follows the decade, without jumping the page to an anchor
      history.replaceState(null, "", decade === "all" ? window.location.pathname + window.location.search : "#" + decade);
      state.decade = decade;
    } else if (button.hasAttribute("data-topic")) {
      state.topic = button.getAttribute("data-topic");
    }
    apply();
  });
  if (input) input.addEventListener("input", function () { state.text = input.value; apply(); });
  window.addEventListener("hashchange", fromHash);
  bar.hidden = false;
  fromHash();
})();
