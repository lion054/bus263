import { useCallback, useEffect, useState } from "react";
import Icon from "../../components/Ui/Icon";
import { haptic } from "../../lib/haptics";
import { biz, usd } from "../../lib/business";
import { Drawer, Empty, Field, PastStrip, Stat, ymd } from "./ui";

const METHOD = { cash: "Cash", ecocash: "EcoCash", innbucks: "InnBucks", onemoney: "OneMoney", card: "Card", other: "Other" };
const when = (s) => (s ? new Date(String(s).replace(" ", "T")).toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "");

const Diff = ({ v, big }) => {
  const n = Math.round(Number(v) * 100) / 100;
  if (Math.abs(n) < 0.01)
    return (
      <span className={`b-diff is-ok${big ? " is-big" : ""}`}>
        <Icon name="check" /> Exactly right
      </span>
    );
  return <span className={`b-diff ${n < 0 ? "is-short" : "is-over"}${big ? " is-big" : ""}`}>{n < 0 ? `Short ${usd(-n)}` : `Over ${usd(n)}`}</span>;
};

const State = ({ c }) => {
  const s = c.record ? c.record.status : "open";
  return <span className={`b-state is-${s}`}>{s === "open" ? "Not counted" : s === "submitted" ? "Waiting for check" : "Confirmed"}</span>;
};

/** One person's day: what they took, what they must hand in, the count, the tickets. */
const Sheet = ({ c, canCount, onCounted, children }) => {
  const [cash, setCash] = useState("");
  const [note, setNote] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const rec = c.record;
  const others = Object.entries(c.by_method).filter(([k]) => k !== "cash");
  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setErr("");
    try {
      const r = await biz.submitCashup({ date: c.day, declared_cash: cash, note });
      haptic(Math.abs(r.record.variance) < 0.01 ? "success" : "warning");
      setCash("");
      onCounted(r);
    } catch (x) {
      haptic("error");
      setErr(x.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="b-stack">
      <div className="b-cash">
        <div className="b-cash__main">
          <span>Cash to hand in</span>
          <b>{usd(c.hand_in)}</b>
          <em>
            {c.tickets} ticket{c.tickets === 1 ? "" : "s"} · {c.seats} seat{c.seats === 1 ? "" : "s"} · {usd(c.total)} sold
          </em>
        </div>
        <dl className="b-cash__calc">
          <div>
            <dt>Cash taken</dt>
            <dd>{usd(c.cash)}</dd>
          </div>
          {c.commission > 0 && (
            <div>
              <dt>Your commission{c.user.commission_pct !== null ? ` (${c.user.commission_pct}%)` : ""}</dt>
              <dd>−{usd(c.commission)}</dd>
            </div>
          )}
          <div className="is-total">
            <dt>Hand in</dt>
            <dd>{usd(c.hand_in)}</dd>
          </div>
          {others.map(([k, v]) => (
            <div key={k} className="is-aside">
              <dt>{METHOD[k] || k} (not in your cash)</dt>
              <dd>{usd(v)}</dd>
            </div>
          ))}
        </dl>
      </div>

      {rec && (
        <div className={`b-cashrec is-${rec.status}`}>
          <div>
            <b>{rec.status === "confirmed" ? `Confirmed by ${rec.confirmed_by || "manager"}` : "Counted, waiting for your manager to check"}</b>
            <span>
              Counted {usd(rec.declared_cash)} of {usd(rec.expected_cash)} · {when(rec.status === "confirmed" ? rec.confirmed_at : rec.submitted_at)}
              {rec.note ? ` · “${rec.note}”` : ""}
              {rec.confirmed_note ? ` · Manager: “${rec.confirmed_note}”` : ""}
            </span>
          </div>
          <Diff v={rec.variance} big />
        </div>
      )}

      {canCount && (!rec || rec.status !== "confirmed") && c.tickets > 0 && (
        <form className="b-card b-count" onSubmit={submit}>
          <h3>{rec ? "Count again" : "Close my day"}</h3>
          <p className="b-muted">Count the cash in your drawer and enter the total. After you close the day you can't sell more until your manager reopens it.</p>
          <div className="b-count__row">
            <Field label="Cash counted">
              <div className="b-money">
                <span>$</span>
                <input inputMode="decimal" value={cash} onChange={(e) => setCash(e.target.value.replace(/[^\d.]/g, ""))} placeholder={String(c.hand_in)} autoComplete="off" />
              </div>
            </Field>
            <div className="b-count__diff">{cash !== "" && <Diff v={Number(cash) - c.hand_in} big />}</div>
          </div>
          <Field label="Note" hint="Optional: e.g. gave change from my own pocket">
            <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={255} />
          </Field>
          {err && <div className="b-alert">{err}</div>}
          <button className="m-btn b-btn-lg" disabled={busy || cash === ""}>
            {busy ? "Saving…" : `Submit ${cash !== "" ? usd(Number(cash)) : "count"}`}
          </button>
        </form>
      )}
      {children}

      <div className="b-card b-card--flush">
        <div className="b-card__head b-pad">
          <h3>Tickets sold</h3>
        </div>
        {!c.sales || !c.sales.length ? (
          <p className="b-muted b-pad">No tickets sold on this day.</p>
        ) : (
          <div className="b-sales">
            {c.sales.map((t) => (
              <div key={t.ref} className="b-sales__row">
                <span className="b-sales__time">{t.time}</span>
                <span className="b-sales__who">
                  <b>{t.name}</b>
                  <em>
                    <code>{t.ref}</code> · seat {t.seats} · travels {new Date(t.travel + "T00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
                  </em>
                </span>
                <span className={`b-tag${t.method === "cash" ? "" : " is-alt"}`}>{METHOD[t.method] || t.method}</span>
                <b className="b-sales__amt">{usd(t.amount)}</b>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

const Mine = ({ day, onChange }) => {
  const [c, setC] = useState(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    setC(null);
    biz
      .cashup(day)
      .then(setC)
      .catch((e) => setErr(e.message));
  }, [day]);
  if (err) return <div className="b-alert">{err}</div>;
  if (!c) return <div className="b-skel" style={{ height: 320 }} />;
  if (!c.tickets && !c.record)
    return (
      <Empty icon="ticket" title="Nothing sold on this day">
        Tickets you sell show here, with the cash you need to hand in at the end of the day.
      </Empty>
    );
  return (
    <Sheet
      c={c}
      canCount
      onCounted={(r) => {
        setC(r);
        onChange && onChange();
      }}
    />
  );
};

const Board = ({ day, me }) => {
  const [d, setD] = useState(null);
  const [open, setOpen] = useState(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [err, setErr] = useState("");
  const load = useCallback(() => {
    biz
      .cashups(day)
      .then(setD)
      .catch((e) => setErr(e.message));
  }, [day]);
  useEffect(() => {
    setD(null);
    load();
  }, [load]);
  const openPerson = async (p) => {
    setNote("");
    setErr("");
    setOpen({ ...p, loading: true });
    try {
      setOpen(await biz.cashup(day, p.user.id));
    } catch (e) {
      setErr(e.message);
    }
  };
  const review = async (action) => {
    setBusy(true);
    setErr("");
    try {
      const r = await biz.reviewCashup(open.user.id, day, { action, note });
      haptic("success");
      setOpen(r);
      load();
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };
  if (!d) return err ? <div className="b-alert">{err}</div> : <div className="b-skel" style={{ height: 320 }} />;
  const s = d.summary;
  const self = open && open.user && open.user.id === me.user.id;
  return (
    <div className="b-stack">
      <div className="b-stats">
        <Stat label="Sold at counters & agents" value={usd(s.total)} sub={`${d.people.length} ${d.people.length === 1 ? "person" : "people"}`} />
        <Stat label="Cash expected" value={usd(s.hand_in)} sub="Cash to be handed in" />
        <Stat label="Cash counted" value={usd(s.declared)} sub={`${s.submitted + s.confirmed} of ${d.people.length} counted`} />
        <Stat
          label="Difference"
          value={Math.abs(s.variance) < 0.01 ? "$0" : (s.variance < 0 ? "−" : "+") + usd(Math.abs(s.variance))}
          tone={s.variance < -0.009 ? "bad" : undefined}
          sub={s.submitted ? `${s.submitted} waiting for you to check` : s.open ? `${s.open} not counted yet` : "All checked"}
        />
      </div>
      <div className="b-card b-card--flush">
        {!d.people.length && (
          <Empty icon="wallet" title="No counter or agent sales on this day">
            Every person who sells tickets gets a cash-up here.
          </Empty>
        )}
        {d.people.map((p) => (
          <button key={p.user.id} className="b-cashrow" onClick={() => openPerson(p)}>
            <span className="b-avatar">{p.user.name.slice(0, 1)}</span>
            <span className="b-cashrow__who">
              <b>{p.user.name}</b>
              <em>
                {p.user.role_label}
                {p.user.office ? ` · ${p.user.office}` : ""} · {p.tickets} ticket{p.tickets === 1 ? "" : "s"} · {usd(p.total)}
              </em>
            </span>
            <span className="b-cashrow__num">
              <em>Expected</em>
              <b>{usd(p.hand_in)}</b>
            </span>
            <span className="b-cashrow__num">
              <em>Counted</em>
              <b>{p.record ? usd(p.record.declared_cash) : "—"}</b>
            </span>
            <span className="b-cashrow__state">{p.record ? <Diff v={p.record.variance} /> : null}</span>
            <State c={p} />
          </button>
        ))}
      </div>
      <Drawer
        open={!!open}
        wide
        onClose={() => setOpen(null)}
        title={open?.user ? `${open.user.name}'s cash-up` : "Cash-up"}
        sub={
          open?.user
            ? `${open.user.role_label}${open.user.office ? ` · ${open.user.office}` : ""} · ${new Date(day + "T00:00").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}`
            : ""
        }
        foot={
          open &&
          !open.loading && (
            <div className="b-foot">
              {err && <span className="b-foot__err">{err}</span>}
              {open.record && (
                <button className="m-btn m-btn--ghost" disabled={busy} onClick={() => window.confirm(`Reopen ${open.user.name}'s day? They can sell again and must count again.`) && review("reopen")}>
                  Reopen
                </button>
              )}
              {open.record && open.record.status !== "confirmed" && (
                <button className="m-btn" disabled={busy} onClick={() => review("confirm")}>
                  <Icon name="check" /> I received {usd(open.record.declared_cash)}
                </button>
              )}
            </div>
          )
        }
      >
        {open && open.loading && <div className="b-skel" style={{ height: 280 }} />}
        {open && !open.loading && (
          <Sheet c={open} canCount={self} onCounted={(r) => {
              setOpen(r);
              load();
            }}>
            {open.record && open.record.status !== "confirmed" && (
              <Field label="Note for the record" hint="Optional: e.g. short paid from wages">
                <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={255} />
              </Field>
            )}
            {!open.record && !self && <div className="b-banner">{open.user.name} hasn't counted their cash yet. Ask them to open Cash-up and close their day.</div>}
          </Sheet>
        )}
      </Drawer>
    </div>
  );
};

export default function CashUp({ me, canAll }) {
  const [day, setDay] = useState(ymd(new Date()));
  const [view, setView] = useState(canAll ? "team" : "mine");
  const [key, setKey] = useState(0);
  return (
    <div className="b-stack">
      <div className="b-pagehead">
        <div>
          <h1>Cash-up</h1>
          <p>{canAll ? "Every clerk's and agent's takings, counted and checked each day." : "Your takings for the day and the cash to hand in."}</p>
        </div>
        {canAll && (
          <div className="b-seg b-seg--inline" role="tablist">
            <button role="tab" aria-selected={view === "team"} className={view === "team" ? "is-on" : ""} onClick={() => setView("team")}>
              Everyone
            </button>
            <button role="tab" aria-selected={view === "mine"} className={view === "mine" ? "is-on" : ""} onClick={() => setView("mine")}>
              My sales
            </button>
          </div>
        )}
      </div>
      <PastStrip value={day} onChange={setDay} />
      {view === "team" ? <Board key={key} day={day} me={me} /> : <Mine day={day} onChange={() => setKey((k) => k + 1)} />}
    </div>
  );
}
