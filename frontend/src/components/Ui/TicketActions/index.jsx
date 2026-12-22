import { fmtDate, fmtDateTime } from "../../../lib/mobility";
import React, { useEffect, useState } from "react";
import styled from "styled-components";

// The four things a traveller does with an e-ticket: print it, download the PDF, email it, send it on WhatsApp.
// The PDF comes from the server (same document as the email attachment), so every copy looks the same.
const api = process.env.REACT_APP_API_MODULE_DOMAIN;

const Bar = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  justify-content: center;
  margin: 18px 0 6px;
`;
const Btn = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 11px 18px;
  border-radius: 10px;
  border: 1px solid ${(p) => (p.primary ? "#e60505" : "#cbd5e1")};
  background: ${(p) => (p.primary ? "#e60505" : p.wa ? "#25d366" : "#fff")};
  border-color: ${(p) => (p.wa ? "#25d366" : p.primary ? "#e60505" : "#cbd5e1")};
  color: ${(p) => (p.primary || p.wa ? "#fff" : "#0f172a")};
  font-weight: 700;
  font-size: 15px;
  cursor: pointer;
  text-decoration: none;
  &:hover {
    filter: brightness(0.95);
  }
  &:disabled {
    opacity: 0.6;
    cursor: default;
  }
`;
const Form = styled.form`
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  justify-content: center;
  margin: 8px auto 0;
  max-width: 460px;
  input {
    flex: 1 1 220px;
    padding: 11px 14px;
    border: 1px solid #cbd5e1;
    border-radius: 10px;
    font-size: 15px;
  }
`;
const Note = styled.p`
  text-align: center;
  margin: 8px 0 0;
  font-size: 14px;
  color: ${(p) => (p.error ? "#b91c1c" : "#15803d")};
`;

const Help = styled.div`
  max-width: 640px;
  margin: 18px auto 0;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  padding: 14px 18px;
  background: #f8fafc;
  font-size: 14px;
  color: #334155;
  h4 {
    margin: 0 0 8px;
    font-size: 15px;
    color: #0f172a;
  }
  div {
    margin: 4px 0;
  }
  a {
    color: #0f172a;
    font-weight: 700;
    text-decoration: none;
  }
`;

const Status = styled.div`
  max-width: 640px;
  margin: 14px auto 0;
  padding: 10px 16px;
  border-radius: 12px;
  font-size: 14px;
  text-align: center;
  line-height: 1.6;
`;

const TicketActions = ({ bookingId, summary }) => {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const [contacts, setContacts] = useState(null);
  const [walletOpen, setWalletOpen] = useState(false);
  useEffect(() => {
    if (!bookingId) return;
    fetch(`${api}/mobility/eticket/${encodeURIComponent(bookingId)}/contacts`)
      .then((r) => (r.ok ? r.json() : null))
      .then((out) => setContacts(out?.data || null))
      .catch(() => {});
  }, [bookingId]);
  if (!bookingId) return null;

  const pdf = `${api}/mobility/eticket/${encodeURIComponent(bookingId)}.pdf`;
  const absPdf = new URL(pdf, window.location.origin).href;
  const track = `${window.location.origin}/ticket-tracking?booking_id=${encodeURIComponent(bookingId)}`;

  const print = () => {
    // print the PDF itself; if the browser blocks that, open it so they can print from its viewer
    const frame = document.createElement("iframe");
    frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
    frame.src = pdf;
    frame.onload = () => {
      try {
        frame.contentWindow.focus();
        frame.contentWindow.print();
      } catch (e) {
        window.open(pdf, "_blank", "noopener");
      }
      setTimeout(() => frame.remove(), 60000);
    };
    document.body.appendChild(frame);
  };

  const send = async (e) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch(`${api}/mobility/eticket/${encodeURIComponent(bookingId)}/send`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const out = await res.json().catch(() => ({}));
      if (res.ok && out?.data?.sent) {
        setMsg({ ok: true, text: `Sent to ${email}. Check your inbox (and spam) in a minute.` });
        setOpen(false);
      } else setMsg({ ok: false, text: out?.message || "We could not send it. Please try again." });
    } catch (err) {
      setMsg({ ok: false, text: "We could not send it. Please check your connection." });
    }
    setBusy(false);
  };

  const waText = `My Bus263 e-ticket ${bookingId}${summary ? ` (${summary})` : ""}\nView: ${track}\nPDF: ${absPdf}`;

  const ics = `${api}/mobility/eticket/${encodeURIComponent(bookingId)}.ics`;
  const live = contacts && !["Cancelled", "Refunded"].includes(contacts.status);
  const wallet = contacts?.wallet || {};
  const ua = typeof navigator !== "undefined" ? navigator.userAgent : "";
  const ios = /iPhone|iPad|iPod|Macintosh/.test(ua) && (/iPhone|iPad|iPod/.test(ua) || navigator.maxTouchPoints > 1);
  const android = /Android/.test(ua);
  // the phone's own wallet when it has one; on a computer, let them choose
  const walletPick =
    ios && wallet.apple ? wallet.apple : android && wallet.google ? wallet.google : wallet.apple && !wallet.google ? wallet.apple : wallet.google && !wallet.apple ? wallet.google : null;
  const addToWallet = () => (walletPick ? (window.location.href = walletPick) : setWalletOpen((v) => !v));
  const tone = { Booked: ["#e8f7ee", "#15803d"], Processing: ["#fff4e5", "#b45309"], Cancelled: ["#fee2e2", "#b91c1c"], Refunded: ["#e0e7ff", "#3730a3"] }[contacts?.status] || ["#f1f5f9", "#0f172a"];

  return (
    <div>
      {contacts && (
        <Status style={{ background: tone[0], color: tone[1] }}>
          <b>{contacts.status}</b>
          {contacts.status === "Processing" && <span> · We're confirming your seat with the coach company. You'll get an email when it's booked.</span>}
          {contacts.operatorRefs?.map((r) => (
            <span key={r.company + r.ref}>
              {" "}
              · {r.company} ref <b style={{ fontFamily: "monospace", fontSize: 16 }}>{r.ref}</b>
            </span>
          ))}
          {contacts.operatorRefs?.length > 0 && <span style={{ opacity: 0.75 }}> · Bus263 ref {bookingId}</span>}
        </Status>
      )}
      <Bar>
        <Btn type="button" onClick={print}>
          🖨️ Print
        </Btn>
        <Btn as="a" primary href={`${pdf}?download=1`}>
          ⬇️ Download PDF
        </Btn>
        <Btn type="button" onClick={() => setOpen((v) => !v)}>
          ✉️ Send to email
        </Btn>
        {live && (
          <Btn as="a" href={contacts.gcal?.length === 1 ? contacts.gcal[0] : ics} target={contacts.gcal?.length === 1 ? "_blank" : undefined} rel="noopener noreferrer">
            📅 Add to calendar
          </Btn>
        )}
        {live && (wallet.apple || wallet.google) && (
          <Btn type="button" onClick={addToWallet} style={{ background: "#000", borderColor: "#000", color: "#fff" }}>
            👛 Add to Wallet
          </Btn>
        )}
        <Btn as="a" wa href={`https://wa.me/?text=${encodeURIComponent(waText)}`} target="_blank" rel="noopener noreferrer">
          WhatsApp
        </Btn>
      </Bar>
      {walletOpen && (
        <Bar>
          {wallet.apple && (
            <Btn as="a" href={wallet.apple} style={{ background: "#000", borderColor: "#000", color: "#fff" }}>
              Add to Apple Wallet
            </Btn>
          )}
          {wallet.google && (
            <Btn as="a" href={wallet.google} target="_blank" rel="noopener noreferrer" style={{ background: "#000", borderColor: "#000", color: "#fff" }}>
              Add to Google Wallet
            </Btn>
          )}
        </Bar>
      )}
      {open && (
        <Form onSubmit={send}>
          <input type="email" required placeholder="Email address" value={email} onChange={(e) => setEmail(e.target.value)} />
          <Btn primary type="submit" disabled={busy}>
            {busy ? "Sending…" : "Send e-ticket"}
          </Btn>
        </Form>
      )}
      {msg && <Note error={!msg.ok}>{msg.text}</Note>}
      {contacts?.cars?.map((c) => (
        <div key={c.ref} style={{ marginTop: 12, padding: "12px 14px", border: "1px solid #bbf7d0", borderRadius: 12, background: "#f0fdf4", fontSize: 14, lineHeight: 1.55 }}>
          <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: ".08em", textTransform: "uppercase", color: "#15803d" }}>Your car · {c.status}</div>
          <b style={{ fontSize: 16 }}>{c.car}</b>
          <div style={{ color: "#475569" }}>
            {[c.company, c.category, c.chauffeur ? "with chauffeur" : "self-drive", `${c.days} day${c.days === 1 ? "" : "s"}`].filter(Boolean).join(" · ")}
          </div>
          <div>
            <b>Pick up</b> {c.pickup}
            {c.from ? ` · ${fmtDateTime(c.from)}` : ""}
            <br />
            <b>Return</b> {c.dropoff}
            {c.to ? ` · ${fmtDateTime(c.to)}` : ""}
          </div>
          <div style={{ color: "#64748b", fontSize: 13 }}>
            Car ref {c.ref} · ${Number(c.amount).toFixed(2)} paid with your ticket. Bring your driver&apos;s licence and ID.
          </div>
        </div>
      ))}
      {contacts?.passes?.map((p) => (
        <div key={p.ref} style={{ marginTop: 12, padding: "12px 14px", border: "1px solid #c7d2fe", borderRadius: 12, background: "#eef2ff", fontSize: 14, lineHeight: 1.55 }}>
          <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: ".08em", textTransform: "uppercase", color: "#4338ca" }}>
            {p.type} · {p.status}
          </div>
          <b style={{ fontSize: 16 }}>{p.name}</b>
          <div style={{ color: "#475569" }}>
            {p.city}
            {p.start ? ` · ${fmtDate(p.start)}` : ""}
            {p.end && p.end !== p.start ? ` to ${fmtDate(p.end)}` : ""}
            {p.line ? ` · ${p.line}` : ""}
          </div>
          <div style={{ color: "#64748b", fontSize: 13 }}>
            Ref {p.ref} · ${Number(p.amount).toFixed(2)} paid with your ticket. Show this e-ticket to the driver.
          </div>
        </div>
      ))}
      {contacts && (
        <Help>
          <h4>Help with this trip</h4>
          {live && contacts.gcal?.length > 1 && (
            <div>
              Calendar:{" "}
              {contacts.gcal.map((g, i) => (
                <span key={g}>
                  {i ? " · " : ""}
                  <a href={g} target="_blank" rel="noopener noreferrer">
                    Google, trip {i + 1}
                  </a>
                </span>
              ))}{" "}
              · <a href={ics}>Apple / Outlook (all trips)</a>
            </div>
          )}
          {contacts.coaches
            ?.filter((c) => c.phone || c.email)
            .map((c) => (
              <div key={c.name}>
                {c.name}: {c.phone && <a href={`tel:${c.phone.replace(/\s/g, "")}`}>{c.phone}</a>}
                {c.phone && c.email && " · "}
                {c.email && <a href={`mailto:${c.email}`}>{c.email}</a>}
              </div>
            ))}
          <div>
            Bus263:{" "}
            {contacts.support?.whatsapp && (
              <a href={`https://wa.me/${contacts.support.whatsapp}?text=${encodeURIComponent(`Hi, about my booking ${bookingId}`)}`} target="_blank" rel="noopener noreferrer">
                WhatsApp {contacts.support.phone}
              </a>
            )}
            {contacts.support?.whatsapp && contacts.support?.email && " · "}
            {contacts.support?.email && <a href={`mailto:${contacts.support.email}?subject=${encodeURIComponent(`Booking ${bookingId}`)}`}>{contacts.support.email}</a>}
          </div>
          {contacts.support?.hours && <div style={{ color: "#64748b" }}>We're here {contacts.support.hours}.</div>}
        </Help>
      )}
    </div>
  );
};

export default TicketActions;
