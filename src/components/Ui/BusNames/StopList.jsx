/* Every stop the bus makes between your pick-up and drop-off, with its time. */
const short = (t) => String(t || "").replace(/^0/, "").replace(" ", " ");

const StopList = ({ stops, vertical = false, title }) => {
  if (!Array.isArray(stops) || stops.length < 2) return null;
  const via = stops.length - 2;
  return (
    <div className={`m-stops${vertical ? " m-stops--v" : ""}`}>
      <span className="m-stops__label">
        {title || (via > 0 ? `Stops (${via})` : "Direct")}
        {title && <small>{via > 0 ? `${via} stop${via > 1 ? "s" : ""}` : "Direct"}</small>}
      </span>
      <ol className="m-stops__list">
        {stops.map((s, i) => (
          <li key={`${s.id}-${i}`} className={i === 0 || i === stops.length - 1 ? "is-end" : ""}>
            {vertical && <time>{short(s.time)}</time>}
            <b>{s.name}</b>
            {!vertical && s.time && <time>{short(s.time)}</time>}
          </li>
        ))}
      </ol>
    </div>
  );
};

export default StopList;
