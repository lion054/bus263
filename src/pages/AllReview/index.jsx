import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import Container from "../../bootstrap/Container";
import Layout from "../../bootstrap/Layout";
import EmptyState from "../../components/Ui/EmptyState";
import SingleReview from "../../components/Ui/SingleReview";
import { setSeo } from "../../lib/seo";
import { Wrapper } from "./AllReview.styles";

const AllReview = () => {
  const { reveiws } = useSelector((state) => state.busLists);
  const [userProfileInfo, setUserProfileInfo] = useState(null);

  useEffect(() => {
    setUserProfileInfo(JSON.parse(localStorage.getItem("userProfileInfo")));
    setSeo({ title: "Passenger reviews", noindex: true });
  }, []);

  const list = Array.isArray(reveiws) ? reveiws : [];

  return (
    <Layout title="Passenger reviews" userProfileInfo={userProfileInfo}>
      {list.length ? (
        <Container>
          <header className="m-page-head">
            <h1>Passenger reviews</h1>
            <p>{list.length} {list.length === 1 ? "review" : "reviews"} from people who travelled on this bus.</p>
          </header>
          <Wrapper>
            {list.map((item) => <SingleReview item={item} key={item?.id} />)}
          </Wrapper>
        </Container>
      ) : (
        <EmptyState
          icon="★"
          title="No reviews to show yet"
          text="Reviews appear here when you open them from a bus in your search results. Passengers can review a trip after they travel."
          actions={[
            { to: "/booking", label: "Back to results" },
            { to: "/", label: "New search" },
          ]}
        />
      )}
    </Layout>
  );
};

export default AllReview;
