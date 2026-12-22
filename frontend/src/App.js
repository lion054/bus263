import { lazy, Suspense, useEffect, useState } from "react";
import { cachedJson } from "./lib/cache";
import { useDispatch, useSelector } from "react-redux";
import { useHistory } from "react-router";
import { Redirect, Route, Switch } from "react-router-dom";
import { ToastContainer, toast } from "react-toastify";
import { haptic, initHaptics } from "./lib/haptics";
import { initMotion } from "./lib/motion";
import { initAnalytics, trackPage } from "./lib/analytics";
import "react-toastify/dist/ReactToastify.css";
import PrivateRoute from "./components/Ui/PrivateRoute";
// import languageInfo from "./lib/lang.config.json";
import { Home } from "./pages/Home";
// import AllBlog from "./Pages/AllBlog";

import {
  appDataAction,
  contactInfo,
  language,
  webSetting,
} from "./redux/action/busAction";
import TawkMessengerReactUmd from "@tawk.to/tawk-messenger-react";
import "react-loading-skeleton/dist/skeleton.css";
// Every page except Home loads on demand, keeping the first download small
const AllBlog = lazy(() => import("./pages/AllBlog"));
const ForgotPassword = lazy(() => import("./pages/ForgotPassword").then((m) => ({ default: m.ForgotPassword })));
const Login = lazy(() => import("./pages/Login"));
const Signup = lazy(() => import("./pages/Signup").then((m) => ({ default: m.Signup })));
const About = lazy(() => import("./pages/About"));
const AllReview = lazy(() => import("./pages/AllReview"));
const AllWork = lazy(() => import("./pages/AllWork"));
const Booking = lazy(() => import("./pages/Booking"));
const Connections = lazy(() => import("./pages/Connections"));
const TripPlan = lazy(() => import("./pages/TripPlan"));
const Cars = lazy(() => import("./pages/Cars"));
const Trains = lazy(() => import("./pages/Trains"));
const Passes = lazy(() => import("./pages/Passes"));
const Operators = lazy(() => import("./pages/Operators"));
const TrackRequest = lazy(() => import("./pages/TrackRequest"));
const Confirmation = lazy(() => import("./pages/Confirmation"));
const Business = lazy(() => import("./pages/Business"));
const BusinessJoin = lazy(() => import("./pages/Business").then((m) => ({ default: m.BusinessJoin })));
const BusinessConsole = lazy(() => import("./pages/Business/Console"));
const OperatorPage = lazy(() => import("./pages/Business/OperatorPage"));
const Checkout = lazy(() => import("./pages/Checkout"));
const CheckoutPayment = lazy(() => import("./pages/Checkout/checkPayment"));
const Cookies = lazy(() => import("./pages/Cookies"));
const Faq = lazy(() => import("./pages/Faq"));
const NotFound = lazy(() => import("./pages/NotFound"));
const Privacy = lazy(() => import("./pages/Privacy"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const SingleBlog = lazy(() => import("./pages/SingleBlog"));
const SingleWork = lazy(() => import("./pages/SingleWork"));
const Terms = lazy(() => import("./pages/Terms"));
const Tickets = lazy(() => import("./pages/Tickets"));
const TicketTraking = lazy(() => import("./pages/TicketTraking"));
const SingleTestimonials = lazy(() => import("./pages/SingleTestimonials"));


function App() {
  const { webSettingData } = useSelector((state) => state.busLists);

  const [appData, setAppData] = useState(null);
  const dispatch = useDispatch();
  const history = useHistory();

  // Google Analytics page views (only once an ID is set in admin)
  useEffect(() => {
    initAnalytics();
    trackPage(window.location.pathname + window.location.search);
    return history.listen((loc) => setTimeout(() => trackPage(loc.pathname + loc.search), 0));
  }, [history]);

  // Stale-while-revalidate: last visit's data renders immediately, fresh data replaces it.
  useEffect(() => {
    const M = process.env.REACT_APP_API_MODULE_DOMAIN;
    const ok = (r) => (r?.status === "success" ? r.data : undefined);
    cachedJson("settings", `${M}/website/seetings`, ok, (d) => dispatch(webSetting(d)));
    cachedJson("strings", `${M}/localize/strings`, ok, (d) => {
      dispatch(language(d));
      localStorage.setItem("language", JSON.stringify(d));
    });
    cachedJson("footer", `${M}/website/seetings/footer/content`, (r) => ok(r)?.[0], (d) => dispatch(contactInfo(d)));
    cachedJson("app", `${process.env.REACT_APP_API_DOMAIN}/app`, (r) => ok(r)?.[0], (d) => {
      setAppData(d);
      dispatch(appDataAction(d));
    });
  }, [dispatch]);

  // 2026 design layer: motion + haptics once, brand colours from admin web settings
  useEffect(() => {
    initMotion();
    initHaptics();
    // react-toastify v8: wrap the typed helpers so every toast in the app gets a matching haptic
    if (!toast.__haptic) {
      ["success", "error", "warning"].forEach((kind) => {
        const original = toast[kind];
        toast[kind] = (...args) => {
          haptic(kind);
          return original(...args);
        };
      });
      toast.__haptic = true;
    }
  }, []);

  useEffect(() => {
    if (!webSettingData) return;
    const root = document.documentElement.style;
    if (webSettingData.buttoncolor) root.setProperty("--accent", webSettingData.buttoncolor);
    if (webSettingData.buttoncolorhover) root.setProperty("--accent-hover", webSettingData.buttoncolorhover);
    if (webSettingData.buttontextcolor) root.setProperty("--accent-ink", webSettingData.buttontextcolor);
    if (webSettingData.favicon) document.querySelector('link[rel="icon"]').href = webSettingData.favicon;
    try {
      if (webSettingData.buttoncolor) localStorage.setItem("bus:accent", webSettingData.buttoncolor);
    } catch (e) {}
    // first real paint is ready: fade out the HTML splash
    requestAnimationFrame(() => {
      const sp = document.getElementById("splash");
      if (sp && !sp.classList.contains("is-gone")) {
        sp.classList.add("is-gone");
        clearInterval(window.__spTimer);
        setTimeout(() => sp.remove(), 600);
      }
    });
  }, [webSettingData]);

  useEffect(() => {
    setTimeout(() => {
      localStorage.removeItem("token");
      localStorage.removeItem("userProfileInfo");
      localStorage.removeItem("bookingInfo");
      localStorage.removeItem("journeyInfo");
      history.push("/");
      window.location.reload();
    }, 30 * 60 * 1000);
  }, [history]);

  return (
    <>
      <ToastContainer position="top-center" autoClose={3500} newestOnTop />
      {webSettingData?.chat_tawk && (
        <TawkMessengerReactUmd
          propertyId={webSettingData?.property_id}
          widgetId={webSettingData?.widget_id}
        />
      )}

      {webSettingData ? (
        <Suspense fallback={<div className="m-route-loading" aria-busy="true"><i /></div>}>
        <Switch>
          <Route exact path="/" render={() => <Home appData={appData} />} />
          <Route exact path="/blog" component={AllBlog} />
          <Route exact path="/work" component={AllWork} />
          <Route exact path="/blog/details/:id" component={SingleBlog} />
          <Route exact path="/work/:id" component={SingleWork} />
          <Route
            exact
            path="/single-testimonial/:id"
            component={SingleTestimonials}
          />
          <Route exact path="/login" component={Login} />
          <Route exact path="/forgotpassword" component={ForgotPassword} />
          <Route exact path="/signup" component={Signup} />
          <Route exact path="/booking" component={Booking} />
          <Route exact path="/connections" component={Connections} />
          <Route exact path="/trip-plan" component={TripPlan} />
          <Route exact path="/cars" component={Cars} />
          <Route exact path="/trains" component={Trains} />
          <Route exact path="/passes" component={Passes} />
          <Route exact path="/operators" component={Operators} />
          <Route exact path="/track-request" component={TrackRequest} />
          <Route exact path="/confirmation" component={Confirmation} />
          <Route exact path="/business" component={Business} />
          <Route exact path="/business/app" component={BusinessConsole} />
          <Route exact path="/business/join/:token" component={BusinessJoin} />
          <Route exact path="/operator/:slug" component={OperatorPage} />
          <Route exact path="/checkout" component={Checkout} />
          <Route exact path="/check-payment/:id" component={CheckoutPayment} />

          <PrivateRoute path="/tickets">
            <Tickets></Tickets>
          </PrivateRoute>
          <Route exact path="/ticket-tracking" component={TicketTraking} />
          <Route exact path="/about" component={About} />
          <Route exact path="/refund-policy" component={Cookies} />
          <Route exact path="/privacy" component={Privacy} />
          <Route exact path="/terms-and-condition" component={Terms} />
          <Route exact path="/faq" component={Faq} />
          <Redirect exact from="/contact-us" to="/" />
          <Route exact path="/all-review" component={AllReview} />
          <Route exact path="/reset-password" component={ResetPassword} />
          <Route path="*" component={NotFound} />
        </Switch>
        </Suspense>
      ) : null}
    </>
  );
}

export default App;
