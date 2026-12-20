import { Link, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./auth/AuthContext";
import AdminLayout from "./components/AdminLayout";
import RequireAuth from "./components/RequireAuth";
import SiteLayout from "./components/SiteLayout";
import AboutPage from "./pages/AboutPage";
import BookingPage from "./pages/BookingPage";
import ContactPage from "./pages/ContactPage";
import CourtsPage from "./pages/CourtsPage";
import HomePage from "./pages/HomePage";
import ShopPage from "./pages/ShopPage";
import ClientsPage from "./pages/admin/ClientsPage";
import CourtsAdminPage from "./pages/admin/CourtsAdminPage";
import DashboardPage from "./pages/admin/DashboardPage";
import LoginPage from "./pages/admin/LoginPage";
import MessagesPage from "./pages/admin/MessagesPage";
import ProductsAdminPage from "./pages/admin/ProductsAdminPage";
import PromoCodesPage from "./pages/admin/PromoCodesPage";
import ReservationDetailPage from "./pages/admin/ReservationDetailPage";
import ReservationsPage from "./pages/admin/ReservationsPage";
import StaffPage from "./pages/admin/StaffPage";

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        {/* Public site: header + footer */}
        <Route element={<SiteLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/courts" element={<CourtsPage />} />
          <Route path="/shop" element={<ShopPage />} />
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

        {/* Staff login (no header, no sidebar) */}
        <Route path="/admin/login" element={<LoginPage />} />

        {/* Staff area: sidebar, logged-in staff only */}
        <Route
          path="/admin"
          element={
            <RequireAuth>
              <AdminLayout />
            </RequireAuth>
          }
        >
          <Route index element={<DashboardPage />} />
          <Route path="reservations" element={<ReservationsPage />} />
          <Route path="reservations/:id" element={<ReservationDetailPage />} />
          <Route path="clients" element={<ClientsPage />} />
          <Route path="messages" element={<MessagesPage />} />
          <Route path="courts" element={<CourtsAdminPage />} />
          <Route path="products" element={<ProductsAdminPage />} />
          <Route
            path="promo-codes"
            element={
              <RequireAuth superAdminOnly>
                <PromoCodesPage />
              </RequireAuth>
            }
          />
          <Route
            path="staff"
            element={
              <RequireAuth superAdminOnly>
                <StaffPage />
              </RequireAuth>
            }
          />
        </Route>
      </Routes>
    </AuthProvider>
  );
}
