import L from "leaflet";

/*
 * Maps inside a scrolling page on phones: one finger scrolls the page, two fingers move and zoom the map
 * (like Google Maps embeds). A one-finger swipe on the map shows a short hint instead of trapping the page.
 * Call after L.map(): touchFriendly(map). Desktop is unchanged.
 */
export default function touchFriendly(map) {
  if (!map || !L.Browser.touch || !L.Browser.mobile) return;
  const el = map.getContainer();
  map.dragging.disable();
  if (map.tap) map.tap.disable();
  el.style.touchAction = "pan-y pinch-zoom";

  const hint = document.createElement("div");
  hint.textContent = "Use two fingers to move the map";
  hint.style.cssText =
    "position:absolute;inset:0;z-index:1000;display:flex;align-items:center;justify-content:center;background:rgba(15,23,42,.45);color:#fff;font:600 15px/1.3 system-ui,sans-serif;text-align:center;padding:20px;opacity:0;transition:opacity .2s;pointer-events:none";
  el.appendChild(hint);
  let timer = null;
  const show = () => {
    hint.style.opacity = "1";
    clearTimeout(timer);
    timer = setTimeout(() => (hint.style.opacity = "0"), 1200);
  };

  let moved = false;
  const start = (e) => {
    moved = false;
    if (e.touches.length >= 2) {
      map.dragging.enable();
      hint.style.opacity = "0";
    }
  };
  const move = (e) => {
    if (e.touches.length === 1 && !moved) {
      moved = true;
      show();
    }
  };
  const end = (e) => {
    if (e.touches.length < 2) map.dragging.disable();
  };
  el.addEventListener("touchstart", start, { passive: true });
  el.addEventListener("touchmove", move, { passive: true });
  el.addEventListener("touchend", end, { passive: true });
  map.on("unload", () => {
    clearTimeout(timer);
    el.removeEventListener("touchstart", start);
    el.removeEventListener("touchmove", move);
    el.removeEventListener("touchend", end);
  });
}
