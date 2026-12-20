import { useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import SiteFooter from "./SiteFooter";
import SiteHeader from "./SiteHeader";

/** Layout of the public pages: decorative background, header, page content, footer. */
export default function SiteLayout() {
  const { pathname } = useLocation();

  // Start each new page at the top
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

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
