import React from "react";
import ReactDOM from "react-dom";
import { Provider } from "react-redux";
import { BrowserRouter as Router } from "react-router-dom";
import App from "./App";
import "./bootstrap/global.styles.css";
import "./index.css";
import "./theme/modern.css";
import { store } from "./redux/store";
import reportWebVitals from "./reportWebVitals";
import { installFetchDedupe } from "./lib/cache";

installFetchDedupe();

// Links from the route pages and AI assistants: /booking?from=2&to=3&date=2027-01-07 opens that search
(() => {
  try {
    const q = new URLSearchParams(window.location.search);
    if (window.location.pathname === "/booking" && /^\d+$/.test(q.get("from") || "") && /^\d+$/.test(q.get("to") || "")) {
      const d = /^\d{4}-\d{2}-\d{2}$/.test(q.get("date") || "") ? q.get("date") : new Date(Date.now() + 864e5).toISOString().slice(0, 10);
      localStorage.setItem("searchInfo", JSON.stringify({ pickLocation: q.get("from"), dropLocation: q.get("to"), journeydate: d, returnDate: "" }));
      window.history.replaceState(null, "", "/booking");
    }
  } catch (e) {}
})();

ReactDOM.render(
  <React.StrictMode>
    <Provider store={store}>
      <Router>
        <App />
      </Router>
    </Provider>
  </React.StrictMode>,
  document.getElementById("root"),
);

// If you want to start measuring performance in your app, pass a function
// to log results (for example: reportWebVitals(console.log))
// or send to an analytics endpoint. Learn more: https://bit.ly/CRA-vitals
reportWebVitals();
