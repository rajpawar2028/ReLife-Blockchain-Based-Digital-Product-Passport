/**
 * ReLife - Lightweight Scroll Reveal Utility (Synapse UI)
 * Only controls visual reveal transitions on [data-reveal] elements.
 */
(function () {
  if (typeof document === "undefined") return;

  function revealAll() {
    var nodes = document.querySelectorAll("[data-reveal]");
    for (var i = 0; i < nodes.length; i++) {
      nodes[i].classList.add("is-revealed");
    }
  }

  document.addEventListener("DOMContentLoaded", function () {
    var prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReduced || typeof IntersectionObserver === "undefined") {
      revealAll();
      return;
    }

    var targets = document.querySelectorAll("[data-reveal]");
    if (!targets.length) return;

    var observer = new IntersectionObserver(
      function (entries) {
        for (var i = 0; i < entries.length; i++) {
          if (entries[i].isIntersecting) {
            entries[i].target.classList.add("is-revealed");
            observer.unobserve(entries[i].target);
          }
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -24px 0px" }
    );

    for (var j = 0; j < targets.length; j++) {
      observer.observe(targets[j]);
    }
  });
})();
