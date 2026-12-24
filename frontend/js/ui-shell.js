/**
 * ReLife - Glass Dashboard Minimal UI Shell Script
 * Handles UI-only behavior: mobile sidebar toggle, CSS form tabs, radio-card sync, and live DOM mirrors.
 * Does NOT alter wallet, contract, API, or form submission payloads.
 */
(function () {
  if (typeof document === "undefined") return;

  function setupSidebarDrawer() {
    var toggleBtn = document.getElementById("gdSidebarToggle");
    var sidebar = document.getElementById("gdSidebar");
    var backdrop = document.getElementById("gdSidebarBackdrop");
    if (!toggleBtn || !sidebar) return;

    function setOpen(isOpen) {
      sidebar.classList.toggle("is-open", isOpen);
      if (backdrop) backdrop.classList.toggle("is-open", isOpen);
      toggleBtn.setAttribute("aria-expanded", isOpen ? "true" : "false");
    }

    toggleBtn.addEventListener("click", function () {
      setOpen(!sidebar.classList.contains("is-open"));
    });

    if (backdrop) {
      backdrop.addEventListener("click", function () {
        setOpen(false);
      });
    }

    sidebar.addEventListener("click", function (e) {
      var navLink = e.target && e.target.closest ? e.target.closest("a.gd-nav-link:not(.gd-nav-disabled)") : null;
      if (navLink && sidebar.classList.contains("is-open")) {
        setOpen(false);
      }
    });

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && sidebar.classList.contains("is-open")) {
        setOpen(false);
      }
    });
  }

  function setupTabs() {
    var tabButtons = document.querySelectorAll(".gd-tab-btn[data-tab-target]");
    if (!tabButtons.length) return;

    function activateTab(targetName) {
      for (var i = 0; i < tabButtons.length; i++) {
        var isMatch = tabButtons[i].getAttribute("data-tab-target") === targetName;
        tabButtons[i].classList.toggle("is-active", isMatch);
        tabButtons[i].setAttribute("aria-selected", isMatch ? "true" : "false");
      }
      var panels = document.querySelectorAll(".gd-tab-panel[data-tab-panel]");
      for (var j = 0; j < panels.length; j++) {
        panels[j].classList.toggle(
          "is-active",
          panels[j].getAttribute("data-tab-panel") === targetName
        );
      }
    }

    for (var i = 0; i < tabButtons.length; i++) {
      tabButtons[i].addEventListener("click", function () {
        activateTab(this.getAttribute("data-tab-target"));
      });
    }

    // Ensure HTML5 invalid required fields switch to their containing tab cleanly
    document.addEventListener(
      "invalid",
      function (e) {
        var panel = e.target && e.target.closest ? e.target.closest(".gd-tab-panel[data-tab-panel]") : null;
        if (panel && !panel.classList.contains("is-active")) {
          activateTab(panel.getAttribute("data-tab-panel"));
        }
      },
      true
    );
  }

  function setupRadioCards() {
    var cards = document.querySelectorAll(".gd-radio-card[data-radio-select]");
    if (!cards.length) return;

    function syncFromSelect(selectId) {
      var selectEl = document.getElementById(selectId);
      if (!selectEl) return;
      var group = document.querySelectorAll('.gd-radio-card[data-radio-select="' + selectId + '"]');
      for (var i = 0; i < group.length; i++) {
        var active = group[i].getAttribute("data-radio-value") === selectEl.value;
        group[i].classList.toggle("is-selected", active);
        group[i].setAttribute("aria-checked", active ? "true" : "false");
      }
    }

    for (var i = 0; i < cards.length; i++) {
      cards[i].addEventListener("click", function () {
        var selectId = this.getAttribute("data-radio-select");
        var val = this.getAttribute("data-radio-value");
        var selectEl = document.getElementById(selectId);
        if (!selectEl) return;
        selectEl.value = val;
        selectEl.dispatchEvent(new Event("change", { bubbles: true }));
        syncFromSelect(selectId);
      });
    }
  }

  function setupMirrors() {
    var mirrors = document.querySelectorAll("[data-mirror-from]");
    if (!mirrors.length) return;

    function updateMirror(mirrorEl) {
      var srcId = mirrorEl.getAttribute("data-mirror-from");
      var src = document.getElementById(srcId);
      if (!src) return;
      var val = "value" in src && (src.tagName === "INPUT" || src.tagName === "SELECT" || src.tagName === "TEXTAREA")
        ? src.value
        : src.textContent;
      var clean = (val || "").trim();
      var fallback = mirrorEl.getAttribute("data-mirror-fallback") || "—";
      mirrorEl.textContent = clean || fallback;
    }

    for (var i = 0; i < mirrors.length; i++) {
      (function (mirrorEl) {
        var srcId = mirrorEl.getAttribute("data-mirror-from");
        var src = document.getElementById(srcId);
        if (!src) return;
        updateMirror(mirrorEl);
        src.addEventListener("input", function () { updateMirror(mirrorEl); });
        src.addEventListener("change", function () { updateMirror(mirrorEl); });
        if (typeof MutationObserver !== "undefined") {
          var obs = new MutationObserver(function () { updateMirror(mirrorEl); });
          obs.observe(src, { childList: true, characterData: true, subtree: true });
        }
      })(mirrors[i]);
    }
  }

  document.addEventListener("DOMContentLoaded", function () {
    setupSidebarDrawer();
    setupTabs();
    setupRadioCards();
    setupMirrors();
  });
})();
