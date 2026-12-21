import { createPortal } from "react-dom";

/**
 * Renders children straight into <body>. Modals must use this: page wrappers are
 * animated with transforms, and a transformed ancestor turns position: fixed into
 * "fixed to that ancestor", so a modal opened lower down the page lands off screen.
 */
const Portal = ({ children }) => (typeof document === "undefined" ? children : createPortal(children, document.body));

export default Portal;
