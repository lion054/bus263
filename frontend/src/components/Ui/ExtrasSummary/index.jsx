import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getExtras, money, onExtras, removeExtra } from "../../../lib/tripExtras";

const useExtras = () => {
  const [items, setItems] = useState(getExtras);
  useEffect(() => onExtras(() => setItems(getExtras())), []);
  return items;
};

/** Checkout: a car's refundable deposit, highlighted so it is no surprise at pick-up. */
export const DepositNotice = ({ compact = false }) => {
  const car = useExtras().find((x) => x.kind === "car" && Number(x.deposit) > 0);
  if (!car) return null;
  return (
    <div className={`m-dep${compact ? " m-dep--compact" : ""}`} role="note">
      <span className="m-dep__icon" aria-hidden="true">
        🔑
      </span>
      <span>
        <b>{money(car.deposit)} refundable deposit at pick-up</b>
        Paid to {car.company || "the car company"} when you collect the {car.title} in {car.city || "town"}, not to Bus263 and not part of today&apos;s payment. You get it back when the car is returned undamaged.
      </span>
    </div>
  );
};

/** Checkout price summary: the extras added after the seat, and the one total. */
const ExtrasSummary = ({ busTotal, currency = "USD" }) => {
  const items = useExtras();
  if (!items.length) return null;
  const extras = items.reduce((a, x) => a + Number(x.amount || 0), 0);
  return (
    <div className="m-exs">
      <div className="m-exs__head">
        <span>Added to your trip</span>
        <Link to="/extras">Change</Link>
      </div>
      {items.map((x) => (
        <div key={x.id} className="m-exs__line">
          <span>
            <b>{x.title}</b>
            <small>{x.type || (x.kind === "car" ? "Car hire" : "Pass")}</small>
            <button type="button" onClick={() => removeExtra(x.id)}>
              Remove
            </button>
          </span>
          <b>
            {currency} {Number(x.amount).toFixed(2)}
          </b>
        </div>
      ))}
      <div className="m-exs__total">
        <span>Total, one payment</span>
        <b>
          {currency} {(Number(busTotal || 0) + extras).toFixed(2)}
        </b>
      </div>
      <DepositNotice compact />
    </div>
  );
};

export default ExtrasSummary;
export { money };
