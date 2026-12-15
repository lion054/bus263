import styled from "styled-components";
import Button from "../../../bootstrap/Button";

// Inner-page banner (FAQ, About, Terms, Booking…): rounded photo panel with soft gradient.
export const HeroWrapper = styled.div`
  position: relative;
  isolation: isolate;
  overflow: hidden;
  height: 300px;
  margin: 16px auto 56px;
  width: min(var(--maxw, 1152px), calc(100% - 32px));
  border-radius: var(--radius-lg, 24px);
  background: #0f172a url(${(props) => props.img}) center / cover no-repeat;
  animation: m-rise 0.8s var(--ease-out) both;

  &::after {
    content: "";
    position: absolute;
    inset: 0;
    z-index: -1;
    background: linear-gradient(180deg, rgb(2 6 23 / 0.25), rgb(2 6 23 / 0.7));
  }
  > .container {
    height: 100%;
    position: relative;
    z-index: 1;
  }
  @media (max-width: 767px) {
    height: 220px;
    margin-bottom: 32px;
    width: calc(100% - 24px);
    border-radius: 18px;
  }
`;
export const HeroTextWrapper = styled.div`
  position: absolute;
  inset: auto 32px 32px 32px;
  color: white;
  text-align: left;
  @media (max-width: 767px) {
    inset: auto 20px 22px 20px;
  }
`;

export const HeroHeader = styled.h1`
  margin: 0;
  padding: 0;
  color: #fff;
  font-size: clamp(28px, 4.5vw, 48px);
  line-height: 1.05;
  font-weight: 650;
  letter-spacing: -0.035em;
  text-transform: capitalize;
`;
export const HeroSubHeader = styled.p`
  margin: 10px 0 0;
  padding: 0;
  max-width: 620px;
  font-size: 16px;
  line-height: 1.6;
  color: rgb(255 255 255 / 0.8);
`;
export const HeroBtn = styled(Button)`
  text-transform: capitalize;
  ${(props) => `
  background: ${props.btnbgcolor};
  color: ${props.btntextcolor};
  border: none;
  padding: 12px 24px;
  margin: 20px 0 0;
  font-size: 14px;
  border-radius: 12px;
  transition: 0.3s;
  &&:hover {
    background: ${props.btnhvcolor};
  }
`}
`;
