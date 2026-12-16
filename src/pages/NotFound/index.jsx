import { useEffect } from "react";
import { setSeo } from "../../lib/seo";
import { NotFoundPageTitle } from "./NotFound.styles";

const NotFound = () => {
  useEffect(() => setSeo({ title: "Page not found", noindex: true }), []);
  return (
    <div>
      <NotFoundPageTitle>Page not found</NotFoundPageTitle>
    </div>
  );
};

export default NotFound;
