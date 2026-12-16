import { Link } from "react-router-dom";

/* Shared premium empty / error state: icon, title, text and up to three actions. */
const EmptyState = ({ code, icon = "🚌", title, text, actions = [] }) => (
  <section className="m-state" aria-labelledby="m-state-title">
    <div className="m-state__card">
      {code ? <div className="m-state__code" aria-hidden="true">{code}</div>
            : <div className="m-state__icon" aria-hidden="true">{icon}</div>}
      <h1 id="m-state-title" className="m-state__title">{title}</h1>
      {text && <p className="m-state__text">{text}</p>}
      {actions.length > 0 && (
        <div className="m-state__actions">
          {actions.map((a, i) => (
            <Link key={a.to} to={a.to} className={`m-state__btn${i === 0 ? " is-primary" : ""}`}>{a.label}</Link>
          ))}
        </div>
      )}
    </div>
  </section>
);

export default EmptyState;
