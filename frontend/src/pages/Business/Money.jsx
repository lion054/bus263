import { useEffect, useState } from "react";
import Icon, { WhatsAppGlyph } from "../../components/Ui/Icon";
import { haptic } from "../../lib/haptics";
import { biz, usd } from "../../lib/business";
import { Drawer, Empty, Field, Stat } from "./ui";

const PAYOUT = [
  ["smilecash", "SmileCash"],
  ["ecocash", "EcoCash"],
  ["innbucks", "InnBucks"],
  ["onemoney", "OneMoney"],
  ["bank", "Bank transfer"],
];
const TYPE = { sale: "Online ticket", fee: "Plan fee", payout: "Paid to you", refund: "Refund", topup: "You paid in", adjust: "Adjustment" };
const day = (s, o = { day: "numeric", month: "short" }) => new Date(String(s).replace(" ", "T")).toLocaleDateString("en-GB", o);

export const Money = ({ me, reload }) => {
  const [m, setM] = useState(null);
  const [err, setErr] = useState("");
  const [edit, setEdit] = useState(false);
  const [f, setF] = useState({ payout_method: me.company.payout_method || "smilecash", payout_account: me.company.payout_account || "" });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState("");
  const owner = me.user.can.includes("*");
  useEffect(() => {
    biz
      .money()
      .then(setM)
      .catch((e) => setErr(e.message));
  }, []);
  const savePayout = async () => {
    setBusy(true);
    setErrors({});
    try {
      await biz.payout(f);
      haptic("success");
      setEdit(false);
      reload();
    } catch (e) {
      setErrors({ ...e.errors, _: e.message });
    } finally {
      setBusy(false);
    }
  };
  const pay = async () => {
    setBusy(true);
    try {
      const r = await biz.payDue();
      window.location.href = r.pay_url;
    } catch (e) {
      setErr(e.message);
      setBusy(false);
    }
  };
  if (err && !m) return <div className="b-alert">{err}</div>;
  if (!m) return <div className="b-skel" style={{ height: 400 }} />;
  const plan = me.company.plan;
  const rows = m.ledger.filter((l) => !filter || l.type === filter);
  const method = PAYOUT.find(([k]) => k === me.company.payout_method);
  return (
    <div className="b-stack">
      <div className="b-pagehead">
        <div>
          <h1>Money</h1>
          <p>
            Your share of every online ticket{Number(plan.commission_pct) > 0 ? ` (${100 - Number(plan.commission_pct)}% of the fare)` : " (the full fare)"}, paid {plan.payout_days.join(" & ")}.
            Counter sales stay with you.
          </p>
        </div>
      </div>
      {err && <div className="b-alert">{err}</div>}
      <div className="b-balance">
        <div className="b-balance__main">
          <span>{m.available < 0 ? "You owe Bus263" : "Available to pay out"}</span>
          <b className={m.available < 0 ? "is-bad" : ""}>{usd(Math.abs(m.available))}</b>
          {m.available >= 0 ? (
            <em>
              {m.next_payout && m.available > 0
                ? `Paid ${day(m.next_payout, { weekday: "long", day: "numeric", month: "short" })}${method ? ` to ${method[1]} ${me.company.payout_account}` : ""}`
                : m.available > 0
                  ? "Paid on your next payout day"
                  : "Money from online tickets appears here the day after the bus travels."}
            </em>
          ) : (
            <em>Your plan fee was more than this month's online sales so far.</em>
          )}
          {m.available < 0 && owner && (
            <button className="m-btn" onClick={pay} disabled={busy}>
              <Icon name="lock" /> Pay {usd(m.due)} now
            </button>
          )}
        </div>
        <div className="b-balance__side">
          <Stat label="After travel" value={usd(m.pending)} sub="Tickets for trips not yet made" />
          <Stat label="Paid to you so far" value={usd(m.paid_out)} />
        </div>
      </div>
      {!me.company.payout_method ? (
        <button className="b-banner b-banner--action" onClick={() => setEdit(true)}>
          <Icon name="wallet" />
          <div>
            <b>Tell us where to send your money.</b> SmileCash, EcoCash, InnBucks, OneMoney or a bank account.
          </div>
          <Icon name="arrow" />
        </button>
      ) : (
        <div className="b-payto">
          <Icon name="wallet" />
          <span>
            Payouts go to <b>{method ? method[1] : me.company.payout_method}</b> · {me.company.payout_account}
          </span>
          {owner && (
            <button className="b-link" onClick={() => setEdit(true)}>
              Change
            </button>
          )}
        </div>
      )}
      <div className="b-stats">
        <Stat label="Online sales this month" value={usd(m.month.online)} />
        <Stat label="Counter & agent sales this month" value={usd(m.month.counter)} sub="Collected by your team" />
      </div>
      <div className="b-card b-card--flush">
        <div className="b-card__head b-pad">
          <h3>Statement</h3>
          <select value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filter">
            <option value="">Everything</option>
            {Object.entries(TYPE).map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </select>
        </div>
        {!rows.length && <p className="b-muted b-pad">Nothing yet. Each online ticket, fee and payout shows here.</p>}
        <div className="b-ledger">
          {rows.map((l) => (
            <div key={l.id} className="b-ledger__row">
              <span className={`b-ledger__ico is-${l.type}`}>
                <Icon name={l.type === "sale" ? "ticket" : l.type === "payout" ? "wallet" : l.type === "fee" ? "card" : "check"} />
              </span>
              <span className="b-ledger__what">
                <b>{TYPE[l.type] || l.type}</b>
                <em>
                  {l.type === "sale" ? `${l.ref} · fare ${usd(l.gross)}` : l.note || l.ref}
                  {l.type === "sale" && new Date(l.available_on + "T00:00") > new Date() ? ` · available ${day(l.available_on)}` : ""}
                </em>
              </span>
              <span className="b-ledger__date">{day(l.created_at)}</span>
              <b className={`b-ledger__amt${l.amount < 0 ? " is-neg" : ""}`}>{l.amount < 0 ? usd(l.amount) : `+${usd(l.amount)}`}</b>
            </div>
          ))}
        </div>
      </div>
      <Drawer
        open={edit}
        onClose={() => setEdit(false)}
        title="Where should we pay you?"
        foot={
          <div className="b-foot">
            <button className="m-btn" onClick={savePayout} disabled={busy}>
              {busy ? "Saving…" : "Save"}
            </button>
          </div>
        }
      >
        <div className="b-pills b-pills--big">
          {PAYOUT.map(([k, l]) => (
            <button type="button" key={k} className={f.payout_method === k ? "is-on" : ""} onClick={() => setF({ ...f, payout_method: k })}>
              {l}
            </button>
          ))}
        </div>
        <Field label={f.payout_method === "bank" ? "Bank, branch, account name and number" : "Number to pay"} error={errors.payout_account || errors.payout_method} className="b-mt">
          {f.payout_method === "bank" ? (
            <textarea rows="3" value={f.payout_account} onChange={(e) => setF({ ...f, payout_account: e.target.value })} />
          ) : (
            <input value={f.payout_account} onChange={(e) => setF({ ...f, payout_account: e.target.value })} inputMode="tel" placeholder="077…" />
          )}
        </Field>
        {m?.payout_fees && (
          <p className="b-muted b-mt">The cost of sending your money comes out of each payout: {PAYOUT.map(([k, l]) => `${l} ${m.payout_fees[k]}%`).join(" · ")}. SmileCash is the cheapest.</p>
        )}
        <p className="b-muted b-mt">For your security we confirm new payout details by phone before the first payment.</p>
      </Drawer>
    </div>
  );
};

export const Staff = ({ me, go }) => {
  const [list, setList] = useState(null);
  const [inv, setInv] = useState(null);
  const [link, setLink] = useState(null);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const owner = me.user.can.includes("*");
  const load = () =>
    biz
      .staff()
      .then(setList)
      .catch(() => setList([]));
  useEffect(() => {
    load();
  }, []);
  const invite = async () => {
    setBusy(true);
    setErrors({});
    try {
      const r = await biz.saveStaff(inv);
      haptic("success");
      setLink({ ...inv, url: r.invite_link });
      setInv(null);
      load();
    } catch (e) {
      setErrors({ ...e.errors, _: e.message });
    } finally {
      setBusy(false);
    }
  };
  const update = async (u, patch) => {
    await biz.saveStaff(patch, u.id);
    load();
  };
  const roles = me.roles.filter((r) => r.code !== "owner");
  const limit = me.company.plan.staff_limit;
  return (
    <div className="b-stack">
      <div className="b-pagehead">
        <div>
          <h1>Team</h1>
          <p>Everyone gets their own login. {list ? `${list.filter((u) => u.status === "active").length} of ${limit >= 999 ? "unlimited" : limit} used.` : ""}</p>
        </div>
        {owner && (
          <button className="m-btn" onClick={() => setInv({ name: "", phone: "", role: "clerk" })}>
            <Icon name="plus" /> Invite someone
          </button>
        )}
      </div>
      <div className="b-rolecards">
        {[
          ["Manager", "Routes, buses, sales, money (view)"],
          ["Booking clerk", "Sells tickets, sees departures"],
          ["Conductor", "Passenger lists and boarding"],
          ["Agent", "Ticket sellers at ranks, offices or shops: can only sell"],
        ].map(([r, d]) => (
          <div key={r}>
            <b>{r}</b>
            <span>{d}</span>
          </div>
        ))}
      </div>
      <div className="b-card b-card--flush">
        {!list && <div className="b-skel" style={{ height: 200 }} />}
        {list &&
          list.map((u) => (
            <div key={u.id} className={`b-person${u.status !== "active" ? " is-off" : ""}`}>
              <span className="b-avatar">{u.name.slice(0, 1)}</span>
              <span className="b-person__who">
                <b>{u.name}</b>
                <em>
                  {u.phone}
                  {u.office ? ` · ${u.office}` : ""}
                  {u.role === "agent" && Number(u.commission_pct) > 0 ? ` · ${u.commission_pct}% commission` : ""}
                  {u.invited ? " · invite not accepted yet" : u.last_login ? ` · last in ${day(u.last_login)}` : ""}
                </em>
              </span>
              <span className="b-person__stat">
                {u.month_tickets ? (
                  <>
                    <b>{usd(u.month_sales)}</b>
                    <em>{u.month_tickets} tickets this month</em>
                  </>
                ) : null}
              </span>
              {owner && u.role !== "owner" && u.id !== me.user.id ? (
                <span className="b-person__act">
                  <select value={u.role} onChange={(e) => update(u, { role: e.target.value })} aria-label="Role">
                    {roles.map((r) => (
                      <option key={r.code} value={r.code}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                  {u.role === "agent" && (
                    <label className="b-pct" title="Agent commission">
                      <input
                        type="number"
                        min="0"
                        max="50"
                        step="0.5"
                        defaultValue={u.commission_pct ?? 0}
                        onBlur={(e) => Number(e.target.value) !== Number(u.commission_pct) && update(u, { commission_pct: e.target.value })}
                        aria-label="Commission %"
                      />
                      <span>%</span>
                    </label>
                  )}
                  <button className="b-link" onClick={() => update(u, { status: u.status === "active" ? "disabled" : "active" })}>
                    {u.status === "active" ? "Switch off" : "Switch on"}
                  </button>
                </span>
              ) : (
                <span className="b-tag">{u.role_label}</span>
              )}
            </div>
          ))}
      </div>
      <Drawer
        open={!!inv}
        onClose={() => setInv(null)}
        title="Invite to your team"
        sub="They get a WhatsApp link to set their password."
        foot={
          <div className="b-foot">
            <button className="m-btn" onClick={invite} disabled={busy}>
              {busy ? "Sending…" : "Send invite"}
            </button>
          </div>
        }
      >
        {errors._ && (
          <div className="b-alert">
            {errors._}
            {errors.plan && (
              <button className="b-link" onClick={() => go("plan")}>
                See plans
              </button>
            )}
          </div>
        )}
        {inv && (
          <>
            <div className="b-grid2">
              <Field label="Name" error={errors.name}>
                <input value={inv.name} onChange={(e) => setInv({ ...inv, name: e.target.value })} />
              </Field>
              <Field label="Phone (their login)" error={errors.phone}>
                <input value={inv.phone} onChange={(e) => setInv({ ...inv, phone: e.target.value })} inputMode="tel" />
              </Field>
            </div>
            <div className="b-pills b-pills--big b-mt">
              {roles.map((r) => (
                <button type="button" key={r.code} className={inv.role === r.code ? "is-on" : ""} onClick={() => setInv({ ...inv, role: r.code })}>
                  {r.label}
                </button>
              ))}
            </div>
            <div className="b-grid2 b-mt">
              {inv.role === "agent" && (
                <Field label="Commission (%), optional" error={errors.commission_pct} hint="Leave at 0 for salaried agents. Only set it if they keep a share of each ticket.">
                  <input type="number" min="0" max="50" step="0.5" placeholder="0" value={inv.commission_pct ?? ""} onChange={(e) => setInv({ ...inv, commission_pct: e.target.value })} />
                </Field>
              )}
              <Field label={inv.role === "agent" ? "Shop or location" : "Office"} hint="Optional, shows on their cash-up">
                <input
                  value={inv.office || ""}
                  onChange={(e) => setInv({ ...inv, office: e.target.value })}
                  placeholder={inv.role === "agent" ? "e.g. Sakubva market kiosk" : "e.g. Road Port office"}
                />
              </Field>
            </div>
          </>
        )}
      </Drawer>
      <Drawer open={!!link} onClose={() => setLink(null)} title="Invite sent" sub={link ? `${link.name} can now set a password.` : ""}>
        {link && (
          <>
            <p className="b-muted">If the WhatsApp message doesn't arrive, send them this link yourself:</p>
            <input className="b-copy" readOnly value={link.url} onFocus={(e) => e.target.select()} />
            <a
              className="m-btn b-btn-block b-mt"
              target="_blank"
              rel="noreferrer"
              href={`https://wa.me/${link.phone.replace(/\D/g, "").replace(/^0/, "263")}?text=${encodeURIComponent(`Hi ${link.name.split(" ")[0]}, here's your login for ${me.company.name} on Bus263: ${link.url}`)}`}
            >
              <WhatsAppGlyph width="16" height="16" /> Send on WhatsApp
            </a>
          </>
        )}
      </Drawer>
    </div>
  );
};

export const Plan = ({ me, reload }) => {
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");
  const cur = me.company.plan;
  const choose = async (p) => {
    const up = Number(p.monthly_fee) > Number(cur.monthly_fee);
    if (
      !window.confirm(
        up
          ? `Move to ${p.name}? ${me.company.in_trial ? "You're in your free trial, so nothing is charged yet." : `You pay ${usd(p.monthly_fee)} a month, only for the days left this month.`}`
          : `Move to ${p.name}?`,
      )
    )
      return;
    setBusy(p.code);
    setMsg("");
    try {
      await biz.plan(p.code);
      haptic("success");
      reload();
    } catch (e) {
      setMsg(e.message);
    } finally {
      setBusy("");
    }
  };
  return (
    <div className="b-stack">
      <div className="b-pagehead">
        <div>
          <h1>Plan</h1>
          <p>Starter is free with 2% on online fares, Growth takes 1%, and on Fleet you keep 100%. The fee comes out of your online sales; change any time.</p>
        </div>
      </div>
      {msg && <div className="b-alert">{msg}</div>}
      <div className="b-plans b-plans--app">
        {me.plans.map((p) => {
          const on = p.code === cur.code;
          return (
            <article key={p.code} className={`b-plan${on ? " is-current" : ""}`}>
              {on && <span className="b-plan__pop">Your plan</span>}
              <h3>{p.name}</h3>
              <p className="b-plan__tag">{p.tagline}</p>
              <div className="b-plan__price">
                <b>{usd(p.monthly_fee)}</b>
                <span>/ month</span>
              </div>
              <div className="b-plan__comm">
                <b>{100 - Number(p.commission_pct || 0)}%</b> of every online fare is yours
              </div>
              <ul>
                <li>
                  <Icon name="check" /> {p.staff_limit >= 999 ? "Unlimited" : p.staff_limit} logins
                </li>
                <li>
                  <Icon name="check" /> Payouts {p.payout_days.join(", ")}
                </li>
                {p.branding && (
                  <li>
                    <Icon name="check" /> Your colours on your page & console
                  </li>
                )}
                {p.priority && (
                  <li>
                    <Icon name="check" /> Top of search, priority support
                  </li>
                )}
              </ul>
              {!on && (
                <button className="m-btn b-btn-block" disabled={!!busy} onClick={() => choose(p)}>
                  {busy === p.code ? "Switching…" : Number(p.monthly_fee) > Number(cur.monthly_fee) ? `Upgrade to ${p.name}` : `Switch to ${p.name}`}
                </button>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
};

export const Settings = ({ me, reload }) => {
  const c = me.company;
  const [f, setF] = useState({ about: c.about || "", phone: c.phone || "", email: c.email || "", color: c.color || "#e60505" });
  const [logo, setLogo] = useState(null);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [ok, setOk] = useState(false);
  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    setOk(false);
    try {
      const fd = new FormData();
      fd.append("about", f.about);
      fd.append("phone", f.phone);
      fd.append("email", f.email);
      if (c.plan.branding) fd.append("color", f.color);
      if (logo) fd.append("logo", logo);
      await biz.settings(fd);
      haptic("success");
      setOk(true);
      setLogo(null);
      reload();
    } catch (x) {
      setErrors({ ...x.errors, _: x.message });
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="b-stack">
      <div className="b-pagehead">
        <div>
          <h1>Company page</h1>
          <p>What passengers see about you on Bus263.</p>
        </div>
        <a className="m-btn m-btn--ghost" href={`/operator/${c.slug}`} target="_blank" rel="noreferrer">
          View my page <Icon name="arrow" />
        </a>
      </div>
      <form className="b-card b-settings" onSubmit={save}>
        <div className="b-logo">
          {logo ? <img src={URL.createObjectURL(logo)} alt="" /> : c.logo ? <img src={c.logo} alt="" /> : <span className="b-side__mono">{c.name.slice(0, 1)}</span>}
          <label className="m-btn m-btn--ghost">
            {c.logo ? "Change logo" : "Upload logo"}
            <input type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => setLogo(e.target.files[0] || null)} />
          </label>
          {errors.logo && <small className="b-err">{errors.logo}</small>}
        </div>
        <Field label="About your company" hint="Fleet, years running, what makes your service good" wide>
          <textarea rows="4" value={f.about} onChange={(e) => setF({ ...f, about: e.target.value })} maxLength={1200} />
        </Field>
        <div className="b-grid2">
          <Field label="Bookings phone" error={errors.phone}>
            <input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} inputMode="tel" />
          </Field>
          <Field label="Email" error={errors.email}>
            <input value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} inputMode="email" />
          </Field>
        </div>
        <Field label="Brand colour" error={errors.color} hint={c.plan.branding ? "Used on your page and your console" : "Comes with Growth and Fleet plans"}>
          <div className="b-color">
            <input type="color" value={f.color} disabled={!c.plan.branding} onChange={(e) => setF({ ...f, color: e.target.value })} />
            <code>{f.color}</code>
          </div>
        </Field>
        {errors._ && <div className="b-alert">{errors._}</div>}
        {ok && <div className="b-okay">Saved</div>}
        <button className="m-btn" disabled={busy}>
          {busy ? "Saving…" : "Save"}
        </button>
      </form>
    </div>
  );
};

export { Empty };
