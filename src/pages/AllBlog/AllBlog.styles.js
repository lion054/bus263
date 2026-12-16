import styled from "styled-components";
import Card from "../../components/Ui/Card";

export const HeaderWrapper = styled.div`
  position: sticky;
  top: 0;
  width: 100%;
  z-index: 1;
`;
export const BlogPageHeaderWrapper = styled.div`
  background: radial-gradient(900px 300px at 50% 0%, #fff1f0 0%, #fff 75%);
  border-bottom: 1px solid #eef0f4;
  text-align: center;
  padding: 56px 20px 44px;
  h2, h1 {
    margin: 0 0 8px;
    font-size: clamp(30px, 4vw, 42px);
    font-weight: 800;
    letter-spacing: -0.02em;
    color: #111 !important;
  }
  p, p * {
    margin: 0;
    color: #667085 !important;
    font-size: 15px;
  }
`;
export const BlogWrapper = styled.div`
  padding: 50px 0px;
  margin: -10px;
  @media (max-width: 922px) {
    padding: 50px 0px;
  }
`;
export const InnerBlogCard = styled.div`
  margin: 10px;
`;
export const SingleCard = styled(Card)``;
export const PaginationWrapper = styled.div`
  .paginationBttn {
    list-style: none;
    display: flex;
    justify-content: center;
    margin: 0;
    padding: 0;
    padding-top: 20px;
  }
  .paginationBttn a {
    padding: 3px 10px;
    border: 1px solid ${(props) => props?.btnAndBorderColor};
    margin-right: 10px;
    border-radius: 5px;
    transition: 0.3s;
    cursor: pointer;
    &:hover {
      color: ${(props) => props?.btnColor};
      background: ${(props) => props?.btnAndBorderColor};
    }
  }
`;
export const BlogPageTitle = styled.h2`
  text-transform: none;
`;
export const BlogPageSubTitle = styled.p`
  text-transform: none;
`;
export const SpinnerWrapper = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: calc(100vh - 360px);
  width: 100%;
`;
export const BlogWarning = styled.h2`
  text-align: center;
  font-size: 20px;
  margin: 20px 0px;
  color: #172839;
`;
