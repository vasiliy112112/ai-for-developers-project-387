import { Route, Routes } from "react-router";
import { AppLayout } from "./layout/AppLayout";
import { BookingPage } from "./pages/BookingPage";
import { CatalogPage } from "./pages/CatalogPage";
import { HomePage } from "./pages/HomePage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { OwnerBookingsPage } from "./pages/OwnerBookingsPage";
import { OwnerEventTypesPage } from "./pages/OwnerEventTypesPage";

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<HomePage />} />
        <Route path="book" element={<CatalogPage />} />
        <Route path="book/:eventTypeId" element={<BookingPage />} />
        <Route path="owner/event-types" element={<OwnerEventTypesPage />} />
        <Route path="owner/bookings" element={<OwnerBookingsPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
