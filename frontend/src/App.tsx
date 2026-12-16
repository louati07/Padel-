import { Link, Route, Routes } from "react-router-dom";
import Navbar from "./components/Navbar";
import BookingPage from "./pages/BookingPage";
import CourtsPage from "./pages/CourtsPage";
import HomePage from "./pages/HomePage";
import ClientsPage from "./pages/admin/ClientsPage";
import CourtsAdminPage from "./pages/admin/CourtsAdminPage";
import DashboardPage from "./pages/admin/DashboardPage";
import PromoCodesPage from "./pages/admin/PromoCodesPage";
import ReservationsPage from "./pages/admin/ReservationsPage";

export default function App() {
  return (
    <>
      <Navbar />
      <main className="container page">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/courts" element={<CourtsPage />} />
          <Route path="/booking" element={<BookingPage />} />
          <Route path="/admin" element={<DashboardPage />} />
          <Route path="/admin/reservations" element={<ReservationsPage />} />
          <Route path="/admin/courts" element={<CourtsAdminPage />} />
          <Route path="/admin/clients" element={<ClientsPage />} />
          <Route path="/admin/promo-codes" element={<PromoCodesPage />} />
          <Route
            path="*"
            element={
              <div className="empty-state">
                <h2>Page introuvable</h2>
                <Link to="/">Retour à l'accueil</Link>
              </div>
            }
          />
        </Routes>
      </main>
      <footer className="site-footer">PadelPro — Projet Fédérateur IRM 2A</footer>
    </>
  );
}
