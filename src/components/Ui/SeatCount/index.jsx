import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { toast } from "react-toastify";
import {
  Adult,
  Children,
  FreeLuggage,
  InputArea,
  InputHeader,
  PaidLuggage,
  PriceField,
  SingleInput,
  Special,
  SpecialLuggageWrap,
} from "./SeatCount.styles.js";
import { CommonNavItem } from "../BoardingAndDropping/BoardingAndDropping.styles.js";
import { Input } from "../TrackOrder/TrackOrder.styles.js";
import { CheckBoxUl, CommonLabel } from "./../SideBar/SideBar.styles.js";

const SeatCount = ({
  totalSelectSeat,
  setTotalSelectSeat,
  setAdultSelectSeat,
  adultSelectSeat,
  setSpecialSelectSeat,
  childrenSelectSeat,
  setChildrenSelectSeat,
  specialSelectSeat,
  luggageSettings,
  setLuggageData,
  setNewLuggageData,
  newLuggageData,
  setSpecialLuggageName,
  specialLuggageName,
}) => {
  const { webSettingData, languageData } = useSelector(
    (state) => state.busLists
  );
  const [showSpecialLuggage, setShowSpecialLuggage] = useState(true);

  const [bookingData, setBookingData] = useState(null);
  // const [languageData, setLanguageData] = useState();

  useEffect(() => {
    const bookingInfo = JSON.parse(localStorage.getItem("bookingInfo"));
    setBookingData(bookingInfo);
  }, []);
  // useEffect(() => {
  //   fetch(`${process.env.REACT_APP_API_MODULE_DOMAIN}/localize/strings`)
  //     .then((res) => res.json())
  //     .then((data) => setLanguageData(data.data));
  // }, []);

  const handleChildren = (e) => {
    if (e.target.value < 0) return;

    // Ensure totalSet is not negative
    const totalSet = Math.max(0, totalSelectSeat - Number(specialSelectSeat));

    if (e.target.value > totalSet) {
      toast.error(
        languageData?.seat_limit_exceeded
          ? languageData?.seat_limit_exceeded[webSettingData?.language]
          : "seat_limit_exceeded"
      );
    } else {
      if (e.target.value > Number(bookingData?.cseat)) {
        toast.error(
          `${bookingData?.cseat} ${
            languageData?.children_seats_only
              ? languageData?.children_seats_only[webSettingData?.language]
              : "children_seats_only"
          }`
        );
        setChildrenSelectSeat(e.target.value - 1);
        return;
      }
      setChildrenSelectSeat(e.target.value);

      setAdultSelectSeat(
        Number(specialSelectSeat) + totalSelectSeat - e.target.value
      );
    }
  };

  const handleAdult = (e) => {
    if (e.target.value < 0) return;

    const selectedSeats = Number(totalSelectSeat);

    if (e.target.value > selectedSeats) {
      toast.error(
        `${
          languageData?.you_only_selected
            ? languageData?.you_only_selected[webSettingData?.language]
            : "you_only_selected"
        } ${selectedSeats} ${
          languageData?.seats
            ? languageData?.seats[webSettingData?.language]
            : "seats"
        }`
      );
      setAdultSelectSeat(selectedSeats); // Set to max available seats
    } else {
      setAdultSelectSeat(e.target.value);
    }
  };

  const handleSpecial = (e) => {
    if (e.target.value < 0) return;

    // Ensure totalSet is not negative
    const totalSet = Math.max(0, totalSelectSeat - Number(childrenSelectSeat));

    if (e.target.value > totalSet) {
      toast.error(
        languageData?.seat_limit_exceeded
          ? languageData?.seat_limit_exceeded[webSettingData?.language]
          : "seat_limit_exceeded"
      );
    } else {
      if (e.target.value > Number(bookingData?.spseat)) {
        toast.error(
          `${bookingData?.spseat}${
            languageData?.special_seats_only
              ? languageData?.special_seats_only[webSettingData?.language]
              : "special_seats_only"
          }`
        );
        setSpecialSelectSeat(e.target.value - 1);
        return;
      }
      setSpecialSelectSeat(e.target.value);

      setAdultSelectSeat(
        totalSelectSeat - Number(childrenSelectSeat) - e.target.value
      );
    }
  };

  const handleLuggage = (e, canTakeTotal) => {
    const totalSeat = totalSelectSeat - Number(childrenSelectSeat);
    const value = Number(e.target.value) || "";
    const limit = canTakeTotal;
    const target = e.target.id;
    console.log(totalSeat, canTakeTotal);

    switch (target) {
      // case 'free_luggage_pcs':
      //    if (value > limit) {
      //       toast.error(`You can't take more than ${limit}`);
      //       setNewLuggageData((prev) => ({
      //          ...prev,
      //          free_luggage_pcs: limit,
      //       }));
      //       return;
      //    } else if (value < 0) {
      //       setNewLuggageData((prev) => ({
      //          ...prev,
      //          free_luggage_pcs: '',
      //       }));
      //    } else {
      //       setNewLuggageData((prev) => ({
      //          ...prev,
      //          free_luggage_pcs: value,
      //       }));
      //    }
      //    break;

      case "paid_max_luggage_pcs":
        if (value > limit) {
          toast.error(
            `${
              languageData?.you_cant_take_more_than
                ? languageData?.you_cant_take_more_than[
                    webSettingData?.language
                  ]
                : "you_cant_take_more_than"
            } ${limit}`
          );
          setNewLuggageData((prev) => ({
            ...prev,
            paid_max_luggage_pcs: limit,
          }));
          return;
        } else if (value < 0) {
          setNewLuggageData((prev) => ({
            ...prev,
            paid_max_luggage_pcs: "",
          }));
        } else {
          setNewLuggageData((prev) => ({
            ...prev,
            paid_max_luggage_pcs: value,
          }));
        }
        break;

      // case 'free_luggage_kg':
      //    if (value > limit) {
      //       toast.error(`You can't take more than ${limit}`);
      //       setNewLuggageData((prev) => ({
      //          ...prev,
      //          free_luggage_kg: limit,
      //       }));
      //       return;
      //    } else if (value < 0) {
      //       setNewLuggageData((prev) => ({
      //          ...prev,
      //          free_luggage_kg: '',
      //       }));
      //    } else {
      //       setNewLuggageData((prev) => ({
      //          ...prev,
      //          free_luggage_kg: value,
      //       }));
      //    }
      //    break;

      case "paid_max_luggage_kg":
        if (value > limit) {
          toast.error(
            `${
              languageData?.you_cant_take_more_than
                ? languageData?.you_cant_take_more_than[
                    webSettingData?.language
                  ]
                : "you_cant_take_more_than"
            } ${limit}`
          );
          setNewLuggageData((prev) => ({
            ...prev,
            paid_max_luggage_kg: limit,
          }));
          return;
        } else if (value < 0) {
          setNewLuggageData((prev) => ({
            ...prev,
            paid_max_luggage_kg: "",
          }));
        } else {
          setNewLuggageData((prev) => ({
            ...prev,
            paid_max_luggage_kg: value,
          }));
        }
        break;

      default:
        break;
    }
  };

  return (
    <>
      {webSettingData?.luggage_service && (
        <div className="m-lug-note" role="note">
          <span aria-hidden="true">🧳</span>
          <div>
            <strong>{Number(luggageSettings?.free_luggage_kg) > 0 ? `${Number(luggageSettings.free_luggage_kg)} kg of luggage included` : "Luggage included"}</strong>
            {(Number(luggageSettings?.max_length) > 0 || Number(luggageSettings?.max_weight) > 0) && (
              <p>
                Special items up to {Number(luggageSettings?.max_length) > 0 && `${Number(luggageSettings.max_length)} m`}
                {Number(luggageSettings?.max_length) > 0 && Number(luggageSettings?.max_weight) > 0 && " and "}
                {Number(luggageSettings?.max_weight) > 0 && `${Number(luggageSettings.max_weight)} kg`}.
              </p>
            )}
          </div>
        </div>
      )}

      <InputArea>
        {Number(bookingData?.cseat) > 0 && (<Children>
          <InputHeader htmlFor="children">
            {languageData?.booking_page_children_seat[webSettingData?.language]}
          </InputHeader>
          <SingleInput
            id="children"
            type="number"
            inputProps={{ min: 0, max: bookingData?.cseat }}
            min={0}
            max={bookingData?.cseat}
            value={childrenSelectSeat}
            disabled={Number(bookingData?.cseat == 0)}
            onChange={handleChildren}
            placeholder="0"
          />
        </Children>)}
        {/* end children */}
        <div className="m-seatsum" aria-live="polite">
          {Number(totalSelectSeat) > 0 ? (
            <>
              <b>{totalSelectSeat} seat{Number(totalSelectSeat) > 1 ? "s" : ""} selected</b>
              <span>
                {adultSelectSeat} adult{Number(adultSelectSeat) === 1 ? "" : "s"}
                {Number(childrenSelectSeat) > 0 ? ` · ${childrenSelectSeat} child${Number(childrenSelectSeat) > 1 ? "ren" : ""}` : ""}
                {Number(specialSelectSeat) > 0 ? ` · ${specialSelectSeat} special` : ""}
              </span>
            </>
          ) : (
            <span>Tap a free seat on the map to choose it.</span>
          )}
        </div>
        {/* end Adult */}
        {Number(bookingData?.spseat) > 0 && (<Special>
          <InputHeader htmlFor="special">
            {languageData?.booking_page_special_seat[webSettingData?.language]}
          </InputHeader>
          <SingleInput
            id="special"
            type="number"
            inputProps={{ min: 0, max: bookingData?.spseat }}
            min={0}
            max={bookingData?.spseat}
            value={specialSelectSeat}
            disabled={Number(bookingData?.spseat == 0)}
            onChange={handleSpecial}
            placeholder="0"
          />
        </Special>)}

        {webSettingData?.luggage_service && (
          <>
            {Number(luggageSettings?.paid_max_luggage_pcs) > 0 && (<PaidLuggage>
              <InputHeader htmlFor="paid_max_luggage_pcs">
                {languageData?.paid_luggage
                  ? languageData?.paid_luggage[webSettingData?.language]
                  : "paid_luggage"}
                {" "}(up to {luggageSettings?.paid_max_luggage_pcs} · {webSettingData?.currency_symbol || "$"}{Number(luggageSettings?.price_pcs)} each)
              </InputHeader>
              <SingleInput
                id="paid_max_luggage_pcs"
                type="number"
                value={newLuggageData?.paid_max_luggage_pcs}
                onChange={(e) =>
                  handleLuggage(e, luggageSettings?.paid_max_luggage_pcs)
                }
                placeholder="0"
              />
            </PaidLuggage>)}

            {Number(luggageSettings?.special_max_luggage_pcs) > 0 && (<PaidLuggage>
              <InputHeader htmlFor="paid_max_luggage_kg">
                {languageData?.special_luggage
                  ? languageData?.special_luggage[webSettingData?.language]
                  : "special_luggage"}{" "}
                (up to {luggageSettings?.special_max_luggage_pcs} · {webSettingData?.currency_symbol || "$"}{Number(luggageSettings?.special_price_pcs)} each)
              </InputHeader>
              <SingleInput
                id="paid_max_luggage_kg"
                type="number"
                value={newLuggageData?.paid_max_luggage_kg}
                onChange={(e) =>
                  handleLuggage(e, luggageSettings?.special_max_luggage_pcs)
                }
                placeholder="0"
              />
            </PaidLuggage>)}

            {/* end special */}
          </>
        )}

        {webSettingData?.luggage_service && Number(luggageSettings?.special_max_luggage_pcs) > 0 && (
          <SpecialLuggageWrap>
            <InputHeader htmlFor="free_luggage_pcs">
              {/* {
                     languageData?.booking_page_free_luggage_pcs[
                        webSettingData?.language
                     ]
                  } */}
              <p>
                <input
                  onChange={() => setShowSpecialLuggage((prev) => !prev)}
                  checked={showSpecialLuggage}
                  id="specialLuggage"
                  type="checkbox"
                />
                <span htmlFor="specialLuggage">
                  {languageData?.special_luggage
                    ? languageData?.special_luggage[webSettingData?.language]
                    : "special_luggage"}{" "}
                </span>
              </p>
            </InputHeader>
            {showSpecialLuggage && (
              <SingleInput
                id="free_luggage_pcs"
                type="text"
                value={specialLuggageName}
                onChange={(e) => setSpecialLuggageName(e.target.value)}
                placeholder={
                  languageData?.item_name_here
                    ? languageData?.item_name_here[webSettingData?.language]
                    : "item_name_here"
                }
              />
            )}
          </SpecialLuggageWrap>
        )}
      </InputArea>
      {/* end input area */}
    </>
  );
};

export default SeatCount;
