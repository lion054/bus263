// Haptic feedback for the public site.
// - Android / Chrome: Vibration API.
// - iOS Safari 18+: no vibration API, but toggling a native <input switch> produces a
//   system haptic tick, so we click a hidden one during the same user gesture.
// Respects prefers-reduced-motion and does nothing on desktop pointers.

const PATTERNS = {
  light: 8,
  medium: 14,
  heavy: 22,
  selection: 5,
  success: [10, 50, 14],
  warning: [18, 60, 18],
  error: [24, 40, 24, 40, 24],
};

let iosLabel = null;
const isTouch = () =>
  typeof window !== "undefined" &&
  window.matchMedia &&
  window.matchMedia("(pointer: coarse)").matches;
const reduced = () =>
  window.matchMedia &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function ensureIosSwitch() {
  if (iosLabel || typeof document === "undefined") return iosLabel;
  const label = document.createElement("label");
  label.setAttribute("aria-hidden", "true");
  label.style.cssText =
    "position:fixed;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none;left:-9999px;top:0";
  const input = document.createElement("input");
  input.type = "checkbox";
  input.setAttribute("switch", "");
  input.tabIndex = -1;
  label.appendChild(input);
  document.body.appendChild(label);
  iosLabel = label;
  return label;
}

export function haptic(kind = "light") {
  try {
    if (!isTouch() || reduced()) return;
    const pattern = PATTERNS[kind] ?? PATTERNS.light;
    if (navigator.vibrate) {
      navigator.vibrate(pattern);
      return;
    }
    // iOS fallback: one tick per pulse (max 3), spaced like the pattern
    const label = ensureIosSwitch();
    if (!label) return;
    const pulses = Array.isArray(pattern) ? Math.ceil(pattern.length / 2) : 1;
    label.click();
    for (let i = 1; i < Math.min(pulses, 3); i++) {
      setTimeout(() => label.click(), i * 90);
    }
  } catch (_) {
    /* never let feedback break the UI */
  }
}

// Ripple + haptic on every interactive tap, delegated once for the whole app.
const TAPPABLE =
  'button, .m-btn, .btn, a.m-route, .m-route, .m-icon-btn, .m-nav a, .m-mobile-nav a, [role="button"], [data-haptic], input[type="checkbox"], input[type="radio"]';

export function initHaptics() {
  if (typeof document === "undefined" || window.__busHaptics) return;
  window.__busHaptics = true;

  document.addEventListener(
    "pointerdown",
    (e) => {
      const el = e.target.closest && e.target.closest(TAPPABLE);
      if (!el || el.disabled) return;

      // ripple for our modern buttons
      if (el.classList.contains("m-btn")) {
        const r = el.getBoundingClientRect();
        const size = Math.max(r.width, r.height);
        const dot = document.createElement("span");
        dot.className = "m-ripple";
        dot.style.width = dot.style.height = `${size}px`;
        dot.style.left = `${e.clientX - r.left - size / 2}px`;
        dot.style.top = `${e.clientY - r.top - size / 2}px`;
        el.appendChild(dot);
        setTimeout(() => dot.remove(), 650);
      }

      if (e.pointerType === "touch") {
        haptic(el.getAttribute("data-haptic") || "light");
      }
    },
    { passive: true }
  );
}
