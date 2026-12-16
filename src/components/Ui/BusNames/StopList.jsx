/* Every stop the bus makes between your pick-up and drop-off, with its time. */
const short = (t) => String(t || "").replace(/^0/, "").replace(" ", " ");

const StopList = ({ stops }) => {
  if (!Array.isArray(stops) || stops.length < 2) return null;
  const via = stops.length - 2;
  return (
    <div className="m-stops">
      <span className="m-stops__label">
        {via > 0 ? `Stops (${via})` : "Direct"}
      </span>
      <ol className="m-stops__list">
        {stops.map((s, i) => (
          <li key={`${s.id}-${i}`} className={i === 0 || i === stops.length - 1 ? "is-end" : ""}>
            <b>{s.name}</b>
            {s.time && <time>{short(s.time)}</time>}
          </li>
        ))}
      </ol>
    </div>
  );
};

export default StopList;
