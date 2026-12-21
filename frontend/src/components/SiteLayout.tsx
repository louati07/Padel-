import { Outlet, useLocation } from "react-router-dom";
import { useSmoothScroll } from "../hooks/useSmoothScroll";
import SiteFooter from "./SiteFooter";
import SiteHeader from "./SiteHeader";

/** Layout of the public pages: decorative background, header, page content, footer. */
export default function SiteLayout() {
  const { pathname } = useLocation();

  useSmoothScroll(pathname);

  return (
    <>
      <div className="bg-glow"></div>
      <div className="bg-grid"></div>
      <SiteHeader />
      <Outlet />
      <SiteFooter />
    </>
  );
}
