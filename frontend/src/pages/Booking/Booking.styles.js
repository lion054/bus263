import styled from "styled-components";
import NavItem from "../../bootstrap/NavItem";
import Ul from "../../bootstrap/Ul";
import { Color } from "../../color";
import Hero from "../../components/Ui/Hero";

export const PageLoaderContainer = styled.div`
  height: 100vh;
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
`;

export const HeaderWrapper = styled.div`
  position: sticky;
  top: 0;
  width: 100%;
  z-index: 2;
`;
export const HeroWrapper = styled.div`
  position: relative;
  @media (max-width: 922px) {
    margin-bottom: 20px;
  }
`;
export const HeroComponent = styled(Hero)`
  margin: 16px auto 0;
  height: 232px;
  @media (max-width: 1024px) {
    height: 360px;
  }
  @media (max-width: 767px) {
    height: 420px;
  }
`;
export const SearchFormWrapper = styled.div`
  z-index: 1;
  border-radius: 22px;
  background: rgb(255 255 255 / 0.14);
  border: 1px solid rgb(255 255 255 / 0.22);
  backdrop-filter: blur(14px) saturate(140%);
  -webkit-backdrop-filter: blur(14px) saturate(140%);
  box-shadow: 0 24px 60px rgb(2 6 23 / 0.35);
  padding: 10px;
  max-width: min(1080px, calc(var(--maxw, 1152px) - 64px));
  width: 100%;
  top: 50%;
  left: 50%;
  position: absolute;
  transform: translate(-50%, -50%);
  @media (max-width: 1200px) {
    width: 90%;
  }
`;
export const BookingBody = styled.div`
  padding: 40px 0px;
  display: grid;
  grid-template-columns: 300px minmax(0, 1fr);
  gap: 28px;
  align-items: flex-start;
  @media (max-width: 922px) {
    display: grid;
    grid-template-columns: 100%;
    align-items: flex-start;
  }
`;
export const RightSide = styled.div`
  position: relative;
  height: 100%;
  @media (max-width: 922px) {
    margin-top: 20px;
  }
`;
export const SpinnerWrapper = styled.div`
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
`;
export const CardHeaderListUl = styled(Ul)`
  font-size: 12px;
  margin: 0px;
  padding: 0px;
  list-style: none;
  display: grid;
  grid-template-columns: 17% 13% 16% 13% 15% 13% 14% 10%;
  align-items: flex-end;
  padding-top: 10px;
  padding-bottom: 10px;
  @media (max-width: 1200px) {
    display: gird;
    grid-template-columns: 17% 13% 15% 13% 16% 15% 10% 10%; 
  }
  @media (max-width: 1024px) {
    display: grid;
    grid-template-columns: 17% 13% 15% 13% 15% 14% 18% 10%;
  }
  @media (max-width: 922px) {
    display: grid;
    grid-template-columns: 17% 13% 15% 13% 15% 14% 18% 10%;
  }
`;
export const CardHeaderList = styled(NavItem)`
  text-transform: none;
  font-size: 14px;
  font-weight: 600;
  @media (max-width: 1024px) {
    font-size: 10px;
  }
`;
export const NotFound = styled.p`
  text-align: center;
  font-size: 18px;
  margin: 20px;
  font-weight: 600;
`;
export const ErrorMsg = styled.p`
  text-align: center;
`;
export const TripHeader = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: flex-start;
  margin-top: 24px;
  background: #fff;
  border: 1px solid var(--line, #e6e8ee);
  border-radius: 20px;
  box-shadow: 0 1px 2px rgb(15 20 40 / 4%);
  padding: 18px 24px;
  gap: 8px;
`;
export const TripHeaderLeft = styled.div`
  flex: 1;
  padding-right: 20px;
`;
export const Depature = styled.div`
  font-size: 11.5px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--brand, #e50914);
  margin-bottom: 4px;
`;

export const TripHeaderRight = styled.div`
  flex: 1;
  padding-left: 24px;
  border-left: 1px dashed #dfe2ea;
`;
export const ReturnBtnWraper = styled.div`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
`;
export const Return = styled.div`
  text-transform: none;
  font-size: 12px;
  margin-bottom: 10px;
`;
export const LocationAndDate = styled.div``;

export const Location = styled.h4`
  margin: 0;
  font-size: 22px;
  font-weight: 800;
  letter-spacing: -0.02em;
  color: var(--ink, #111);
`;
export const Date = styled.p`
  margin: 2px 0 0;
  font-size: 14px;
  color: var(--muted, #667085);
`;

export const TestBtn = styled.button`
  border-radius: 3px;
  border: none;
  background: ${Color};
  padding: 10px 20px;
  color: white;
`;
export const InnerContainer = styled.div`
  min-height: calc(100vh - 577px);
`;
