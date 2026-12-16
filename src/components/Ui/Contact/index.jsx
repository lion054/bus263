import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { useHistory } from "react-router";
import TextField from "../../../bootstrap/TextField/index.jsx";
import {
  ContactInputWrapper,
  ContactText,
  ContactWrapper,
  LoginText,
  LoginWrapper,
  Select,
  UserContactWrapper,
} from "./Contact.styles.js";

const Contact = ({
  setPassengerInformation,
  passengerInformation,
  values,
  setValues,
  handleChange,
  setRegesteredUser,
  token,
  paymentStutas,
  setPaymentStutas,
}) => {
  const { webSettingData,languageData } = useSelector((state) => state.busLists);
  const [isDisabled, setIsDisabled] = useState(false);
  const [userProfileInfo, setUserProfileInfo] = useState({});
  const [countryName, setCountryName] = useState([]);
  const exceptThisSymbols = ["e", "E", "+", "-", "."];
  // const [languageData, setLanguageData] = useState();

  const history = useHistory();

  useEffect(() => {
    fetch(`${process.env.REACT_APP_API_MODULE_DOMAIN}/countries`)
      .then((res) => res.json())
      .then((data) => setCountryName(data.data));
  }, []);

  useEffect(() => {
    setIsDisabled((prevState) => !prevState);
  }, [userProfileInfo]);

  useEffect(() => {
    setUserProfileInfo(JSON.parse(localStorage.getItem("userProfileInfo")));
  }, [passengerInformation, token]);

  // useEffect(() => {
  //   fetch(`${process.env.REACT_APP_API_MODULE_DOMAIN}/localize/strings`)
  //     .then((res) => res.json())
  //     .then((data) => setLanguageData(data.data));
  // }, []);

  const handleLogin = async () => {
    history.push({
      pathname: "/login",
      state: {
        update: true,
      },
    });
  };

  useEffect(() => {
    countryName?.find((item, index) => {
      if (item?.id == webSettingData?.country) {
        setValues({ ...values, mobile_country_code: item?.phonecode });
      }
    });
  }, [countryName]);

  return (
    <section className="m-co__card">
      <header className="m-co__head">
        <span className="m-co__step">1</span>
        <div>
          <h2>Contact details</h2>
          <p>We'll send your e-ticket and any trip updates here.</p>
        </div>
        {!userProfileInfo && (
          <button type="button" className="m-co__login" onClick={handleLogin}>Log in for faster checkout</button>
        )}
      </header>
      <div className="m-co__grid">
        <label className="m-cf">
          <span>Email <i>*</i></span>
          <input
            id="email"
            disabled={isDisabled}
            name="login_email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={passengerInformation?.login_email || ""}
            onChange={(e) => setPassengerInformation({ ...passengerInformation, login_email: e.target.value })}
          />
        </label>
        <label className="m-cf">
          <span>Mobile number <i>*</i></span>
          <div className="m-phone">
            {!token && (
              <select name="mobile_country_code" aria-label="Country code" onChange={handleChange} value={values?.mobile_country_code || ""}>
                {countryName.map((item, index) => (
                  <option value={item.phonecode} key={index}>+{item?.phonecode}</option>
                ))}
              </select>
            )}
            <input
              disabled={isDisabled}
              name="login_mobile"
              type="tel"
              inputMode="numeric"
              autoComplete="tel-national"
              placeholder="77 123 4567"
              value={passengerInformation?.login_mobile || ""}
              onChange={(e) => setPassengerInformation({ ...passengerInformation, login_mobile: e.target.value.replace(/[^0-9]/g, "") })}
            />
          </div>
        </label>
      </div>
    </section>
  );
};

export default Contact;
