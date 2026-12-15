// Plain-text excerpt from admin HTML: strips tags/entities and cuts on a word boundary.
export const excerpt = (html = "", max = 120) => {
  if (!html) return "";
  const el = document.createElement("div");
  el.innerHTML = html;
  const text = (el.textContent || "").replace(/\s+/g, " ").trim();
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), max * 0.6)).replace(/[,.;:!?-]+$/, "")}…`;
};
