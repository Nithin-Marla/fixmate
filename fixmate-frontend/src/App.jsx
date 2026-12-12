import React, { lazy, Suspense, useState, useEffect } from 'react'
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom'
import Navbar from './components/Navbar'
import Sidebar from './components/Sidebar'
import { getStoredTheme } from './utils/theme'
import Login from './pages/Login'
import Register from './pages/Register'
import ProtectedRoute from './components/ProtectedRoute'
import LandingPage from './pages/LandingPage'

const CustomerDashboard = lazy(() => import('./pages/CustomerDashboard'))
const PartnerDashboard = lazy(() => import('./pages/PartnerDashboard'))
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'))

function App() {
  const [adminSection, setAdminSection] = useState('overview')

  // Initialize theme on mount
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', getStoredTheme())
  }, [])

  return (
    <Suspense fallback={<div role="status">Loading…</div>}>
      <Router>
        <div className="page-wrapper">
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />

            {/* Customer — top navbar layout */}
            <Route
              path="/customer/dashboard"
              element={
                <ProtectedRoute allowedRole="ROLE_CUSTOMER">
                  <Navbar />
                  <main className="main-content">
                    <CustomerDashboard />
                  </main>
                </ProtectedRoute>
              }
            />

            {/* Partner — sidebar layout */}
            <Route
              path="/partner/dashboard"
              element={
                <ProtectedRoute allowedRole="ROLE_SERVICE_PARTNER">
                  <PartnerDashboard />
                </ProtectedRoute>
              }
            />

            {/* Admin — sidebar layout */}
            <Route
              path="/admin/dashboard"
              element={
                <ProtectedRoute allowedRole="ROLE_ADMIN">
                  <div className="app-shell">
                    <Sidebar
                      role="ROLE_ADMIN"
                      activeSection={adminSection}
                      onSectionChange={setAdminSection}
                    />
                    <div className="app-main">
                      <main className="app-body">
                        <AdminDashboard activeSection={adminSection} onSectionChange={setAdminSection} />
                      </main>
                    </div>
                  </div>
                </ProtectedRoute>
              }
            />
          </Routes>
        </div>
      </Router>
    </Suspense>
  )
}

export default App
