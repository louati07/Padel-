import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
// Order matters: the original design first, then this app's own additions
import "lenis/dist/lenis.css";
import "./styles/site.css";
import "./styles/home.css";
import "./styles/courts.css";
import "./styles/booking.css";
import "./styles/about.css";
import "./styles/contact.css";
import "./styles/shop.css";
import "./styles/admin.css";
import "./styles/app.css";

createRoot(document.getElementById("root") as HTMLElement).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
