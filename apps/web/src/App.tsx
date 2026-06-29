import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import type { RootState } from './store/index.js';
import { LoginPage } from './pages/LoginPage.js';
import { RegisterPage } from './pages/RegisterPage.js';
import { DashboardPage } from './pages/DashboardPage.js';
import { VehiclesPage } from './pages/VehiclesPage.js';
import { TripsPage } from './pages/TripsPage.js';
import { TripDetailPage } from './pages/TripDetailPage.js';
import { ChargingPage } from './pages/ChargingPage.js';
import { SettingsPage } from './pages/SettingsPage.js';
import { PowerwallPage } from './pages/PowerwallPage.js';
import { AppShell } from './components/AppShell.js';
import { AuthGuard } from './components/AuthGuard.js';

export function App() {
  const isAuthenticated = useSelector((state: RootState) => state.auth.accessToken !== null);

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={isAuthenticated ? <Navigate to="/" replace /> : <LoginPage />} />
        <Route path="/register" element={isAuthenticated ? <Navigate to="/" replace /> : <RegisterPage />} />
        <Route element={<AuthGuard />}>
          <Route element={<AppShell />}>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/vehicles" element={<VehiclesPage />} />
            <Route path="/trips" element={<TripsPage />} />
            <Route path="/trips/:id" element={<TripDetailPage />} />
            <Route path="/charging" element={<ChargingPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/powerwall" element={<PowerwallPage />} />
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
