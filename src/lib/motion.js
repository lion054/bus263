// Scroll-reveal + header scroll state + hero parallax, set up once for the whole app.
// Elements opt in with data-reveal (optionally data-reveal="fade" | "zoom" and style="--i:n" for stagger).

let io;

function observe(root) {
  if (!io) return;
  root.querySelectorAll &&
    root.querySelectorAll("[data-reveal]:not(.is-visible)").forEach((el) => io.observe(el));
}

export function initMotion() {
  if (typeof window === "undefined" || window.__busMotion) return;
  window.__busMotion = true;

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  if ("IntersectionObserver" in window && !reduced) {
    io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            io.unobserve(entry.target);
          }
        });
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }
    );
    observe(document);
    // React renders sections asynchronously (API data) — watch for new nodes.
    new MutationObserver((muts) => {
      muts.forEach((m) => m.addedNodes.forEach((n) => n.nodeType === 1 && (n.hasAttribute?.("data-reveal") ? io.observe(n) : observe(n))));
    }).observe(document.body, { childList: true, subtree: true });
  } else {
    const show = () => document.querySelectorAll("[data-reveal]").forEach((el) => el.classList.add("is-visible"));
    show();
    new MutationObserver(show).observe(document.body, { childList: true, subtree: true });
  }

  // header shadow + mobile dock + parallax on one rAF-throttled scroll listener
  let ticking = false;
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      const y = window.scrollY;
      document.querySelector(".m-header")?.classList.toggle("is-scrolled", y > 8);

      const dock = document.querySelector(".m-dock");
      if (dock) {
        const show = y > 520;
        dock.classList.toggle("is-visible", show);
        document.body.classList.toggle("dock-visible", show);
      }

      if (!reduced) {
        const photo = document.querySelector(".m-hero__photo");
        if (photo) photo.style.setProperty("--parallax", `${Math.min(y, 600) * 0.12}px`);
      }
      ticking = false;
    });
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
}
