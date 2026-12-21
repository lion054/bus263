import React, { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import checkboxIcon from "../../../assets/checkbox.svg";


const BusFacilities = ({ facility }) => {
  const { webSettingData, languageData } = useSelector(
    (state) => state.busLists
  );
  const [facilityList, setFacilityList] = useState([]);
  const [singleFacilityList, setSingleFacilityList] = useState([]);
  // const [languageData, setLanguageData] = useState();

  useEffect(() => {
    fetch(`${process.env.REACT_APP_API_MODULE_DOMAIN}/facilities`)
      .then((res) => res.json())
      .then((data) => setFacilityList(data.data));

    const facilityNumber = String(facility || "").split(",").filter(Boolean);
    setSingleFacilityList(facilityNumber);
  }, []);

  // useEffect(() => {
  //   fetch(`${process.env.REACT_APP_API_MODULE_DOMAIN}/localize/strings`)
  //     .then((res) => res.json())
  //     .then((data) => setLanguageData(data.data));
  // }, []);

  const facilityName = (id) => {
    const slectedItem = facilityList?.find((item) => item?.id === id);
    return slectedItem?.name;
  };

  const names = singleFacilityList.map((id) => facilityName(id)).filter(Boolean);
  if (!names.length) return null;

  return (
    <div className="m-fac">
      <h4 className="m-fac__h">
        {languageData?.booking_page_bus_facilities?.[webSettingData?.language] || "On board"}
      </h4>
      <ul className="m-fac__list">
        {names.map((n) => (
          <li key={n}>
            <img src={checkboxIcon} alt="" aria-hidden="true" />
            {n}
          </li>
        ))}
      </ul>
    </div>
  );
};

export default BusFacilities;
