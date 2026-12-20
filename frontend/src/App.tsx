import { Link, Route, Routes } from "react-router-dom";
import AdminLayout from "./components/AdminLayout";
import SiteLayout from "./components/SiteLayout";
import AboutPage from "./pages/AboutPage";
import BookingPage from "./pages/BookingPage";
import ContactPage from "./pages/ContactPage";
import CourtsPage from "./pages/CourtsPage";
import HomePage from "./pages/HomePage";
import ClientsPage from "./pages/admin/ClientsPage";
import CourtsAdminPage from "./pages/admin/CourtsAdminPage";
import DashboardPage from "./pages/admin/DashboardPage";
import MessagesPage from "./pages/admin/MessagesPage";
import PromoCodesPage from "./pages/admin/PromoCodesPage";
import ReservationDetailPage from "./pages/admin/ReservationDetailPage";
import ReservationsPage from "./pages/admin/ReservationsPage";

export default function App() {
  return (
    <Routes>
      {/* Public site: header + footer */}
      <Route element={<SiteLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/courts" element={<CourtsPage />} />
        <Route path="/booking" element={<BookingPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route
          path="*"
          element={
            <section className="page-hero container">
              <h1 className="section-title">
                Page <span>introuvable</span>
              </h1>
              <Link to="/">Retour à l'accueil</Link>
            </section>
          }
        />
      </Route>

      {/* Staff area: sidebar */}
      <Route path="/admin" element={<AdminLayout />}>
        <Route index element={<DashboardPage />} />
        <Route path="reservations" element={<ReservationsPage />} />
        <Route path="reservations/:id" element={<ReservationDetailPage />} />
        <Route path="clients" element={<ClientsPage />} />
        <Route path="messages" element={<MessagesPage />} />
        <Route path="courts" element={<CourtsAdminPage />} />
        <Route path="promo-codes" element={<PromoCodesPage />} />
      </Route>
    </Routes>
  );
}
