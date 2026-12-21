import { useEffect } from "react";
import Layout from "../../bootstrap/Layout";
import EmptyState from "../../components/Ui/EmptyState";
import { setSeo } from "../../lib/seo";

const NotFound = () => {
  useEffect(() => setSeo({ title: "Page not found", noindex: true }), []);
  const user = JSON.parse(localStorage.getItem("userProfileInfo") || "null");
  return (
    <Layout title="Page not found" userProfileInfo={user}>
      <EmptyState
        code="404"
        title="This page took a wrong turn"
        text="The page you're looking for doesn't exist or has moved. Let's get you back on the road."
        actions={[
          { to: "/", label: "Search buses" },
          { to: "/ticket-tracking", label: "Track a ticket" },
          { to: "/faq", label: "Help & FAQ" },
        ]}
      />
    </Layout>
  );
};

export default NotFound;
