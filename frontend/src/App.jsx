import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AppProvider } from './context/ConciergeContext.jsx'
import { AuthProvider } from './context/AuthContext.jsx'
import { useAuth } from './context/useAuth'
import AppShell from './components/AppShell.jsx'
import LandingPage from './pages/LandingPage.jsx'
import DiscoverPage from './pages/DiscoverPage.jsx'
import ExperienceDetailPage from './pages/ExperienceDetailPage.jsx'
import PlannerPage from './pages/PlannerPage.jsx'
import { RestaurantsPage, MoviesPage, ItineraryPage } from './pages/BookingPages.jsx'
import { AccountPage, DashboardPage } from './pages/AccountPages.jsx'
import { BusinessPartnerPage } from './pages/BusinessPages.jsx'
import './App.css'

const AdminPage = lazy(() => import('./pages/AdminPage.jsx').then((module) => ({ default: module.AdminPage })))
const AdminAccessPage = lazy(() => import('./pages/AdminPage.jsx').then((module) => ({ default: module.AdminAccessPage })))

function RequireAuth({ children }) {
  const { user, token, loading, error, retrySession, signOut } = useAuth()
  const location = useLocation()

  // Wait while a session exists in storage but hasn't been verified yet,
  // so a slow /auth/me call never kicks a signed-in user back to /login.
  const stillVerifying = loading || (token && !user)

  if (stillVerifying) {
    return <main className="page-shell container">Checking your sign-in…</main>
  }

  if (error) {
    return (
      <main className="page-shell container">
        <p className="account-error" role="alert">{error}</p>
        <button className="button button-outline" onClick={retrySession}>Try again</button>
        <button className="text-link" onClick={signOut}>Sign in again</button>
      </main>
    )
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location, notice: 'Please log in to view your account.' }} />
  }

  return children
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppProvider>
          <Routes>
            <Route element={<AppShell />}>
              <Route index element={<LandingPage />} />
              <Route path="discover" element={<DiscoverPage />} />
              <Route path="discover/:id" element={<ExperienceDetailPage />} />
              <Route path="planner" element={<PlannerPage />} />
              <Route path="restaurants" element={<RestaurantsPage />} />
              <Route path="movies" element={<MoviesPage />} />
              <Route path="itinerary" element={<ItineraryPage />} />
              <Route path="dashboard" element={<RequireAuth><DashboardPage /></RequireAuth>} />
              <Route path="partner/*" element={<RequireAuth><BusinessPartnerPage /></RequireAuth>} />
              <Route path="admin/*" element={<RequireAuth><Suspense fallback={<main className="page-shell container">Loading admin workspace…</main>}><AdminPage /></Suspense></RequireAuth>} />
              <Route path="admin-access" element={<RequireAuth><Suspense fallback={<main className="page-shell container">Checking admin access…</main>}><AdminAccessPage /></Suspense></RequireAuth>} />
              <Route path="login" element={<AccountPage mode="login" />} />
              <Route path="signup" element={<AccountPage mode="signup" />} />
              <Route path="forgot-password" element={<AccountPage mode="forgot" />} />
              <Route path="reset-password" element={<AccountPage mode="reset" />} />
              <Route path="profile-setup" element={<RequireAuth><AccountPage mode="profile" /></RequireAuth>} />
              <Route path="*" element={<LandingPage />} />
            </Route>
          </Routes>
        </AppProvider>
      </AuthProvider>
    </BrowserRouter>
  )
}

export default App
