import { useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { addServiceImageFallback } from "../../../utils/fallbackImgHandlers.js";
import { excerpt } from "../../../utils/text";
import Icon from "../Icon";
import { CardWrapper } from "./Card.styles.js";

const Card = ({ item, icon, headerLength = 60, url, descriptaionLength = 110, className, style, id }) => {
  const { webSettingData, languageData } = useSelector((state) => state.busLists);
  const readMore =
    item?.button_text || languageData?.card_read_more_btn?.[webSettingData?.language] || "Read more";

  return (
    <CardWrapper className={className} style={style} id={id}>
      <Link to={url} className="mc-media" tabIndex={-1} aria-hidden="true">
        <img src={item?.image} onError={addServiceImageFallback} alt="" loading="lazy" />
      </Link>
      <div className="mc-body">
        {icon && (
          <p className="mc-date">
            <Icon name="calendar" /> {item?.created_at}
          </p>
        )}
        <h3 className="mc-title">
          <Link to={url}>{excerpt(item?.title, Number(headerLength) || 60)}</Link>
        </h3>
        <p className="mc-text">{excerpt(item?.description, Number(descriptaionLength) || 110)}</p>
        <Link to={url} className="m-link mc-more">
          {readMore} <Icon name="arrow" />
        </Link>
      </div>
    </CardWrapper>
  );
};

export default Card;
