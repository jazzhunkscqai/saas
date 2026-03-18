import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useAuthStore } from './stores/authStore';
import LandingPage from './pages/LandingPage';
import BusinessSignup from './pages/BusinessSignup';
import Login from './pages/Login';
import DashboardLayout from './components/layouts/DashboardLayout';
import Dashboard from './pages/Dashboard';
import Businesses from './pages/Businesses';
import Students from './pages/Students';
import Fees from './pages/Fees';
import Approvals from './pages/Approvals';
import Branches from './pages/Branches';
import Users from './pages/Users';
import Materials from './pages/Materials';
import Expenses from './pages/Expenses';
import StudentDetails from './pages/StudentDetails';
import Chat from './pages/Chat';
import Profile from './pages/Profile';
import Leads from './pages/Leads';
import WhatsAppSettings from './pages/WhatsAppSettings';
import GstDashboard from './pages/GstDashboard';

// Component to handle limited access routing
function LimitedAccessGuard({ children }: { children: React.ReactNode }) {
  const { limitedAccess } = useAuthStore();
  const location = useLocation();
  
  // If in limited access mode and not on chat page, redirect to chat
  if (limitedAccess && location.pathname !== '/chat') {
    return <Navigate to="/chat" replace />;
  }
  
  return <>{children}</>;
}

function App() {
  const isHydrated = useAuthStore.persist.hasHydrated();

  if (!isHydrated) {
    return null; // Don't render until hydrated
  }

  const { token, limitedAccess } = useAuthStore();

  console.log('[App] Rendering - token:', !!token, 'limitedAccess:', limitedAccess);

  return (
    <BrowserRouter>
      <Routes>
        {/* Public routes */}
        <Route path="/" element={!token ? <LandingPage /> : <Navigate to={limitedAccess ? "/chat" : "/dashboard"} replace />} />
        <Route path="/login" element={!token ? <Login /> : <Navigate to={limitedAccess ? "/chat" : "/dashboard"} replace />} />
        <Route path="/signup" element={!token ? <BusinessSignup /> : <Navigate to={limitedAccess ? "/chat" : "/dashboard"} replace />} />
        
        {/* Protected routes */}
        <Route
          path="/app/*"
          element={
            token ? (
              <DashboardLayout />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        >
          <Route path="dashboard" element={<LimitedAccessGuard><Dashboard /></LimitedAccessGuard>} />
          <Route path="businesses" element={<LimitedAccessGuard><Businesses /></LimitedAccessGuard>} />
          <Route path="students" element={<LimitedAccessGuard><Students /></LimitedAccessGuard>} />
          <Route path="students/:id" element={<LimitedAccessGuard><StudentDetails /></LimitedAccessGuard>} />
          <Route path="leads" element={<LimitedAccessGuard><Leads /></LimitedAccessGuard>} />
          <Route path="fees" element={<LimitedAccessGuard><Fees /></LimitedAccessGuard>} />
          <Route path="approvals" element={<LimitedAccessGuard><Approvals /></LimitedAccessGuard>} />
          <Route path="branches" element={<LimitedAccessGuard><Branches /></LimitedAccessGuard>} />
          <Route path="users" element={<LimitedAccessGuard><Users /></LimitedAccessGuard>} />
          <Route path="materials" element={<LimitedAccessGuard><Materials /></LimitedAccessGuard>} />
          <Route path="expenses" element={<LimitedAccessGuard><Expenses /></LimitedAccessGuard>} />
          <Route path="gst" element={<LimitedAccessGuard><GstDashboard /></LimitedAccessGuard>} />
          <Route path="whatsapp" element={<LimitedAccessGuard><WhatsAppSettings /></LimitedAccessGuard>} />
          <Route path="chat" element={<Chat />} />
          <Route path="profile" element={<Profile />} />
          <Route index element={<Navigate to={limitedAccess ? "/app/chat" : "/app/dashboard"} replace />} />
        </Route>

        {/* Legacy routes redirect to /app */}
        <Route path="/dashboard" element={<Navigate to="/app/dashboard" replace />} />
        <Route path="/businesses" element={<Navigate to="/app/businesses" replace />} />
        <Route path="/students" element={<Navigate to="/app/students" replace />} />
        <Route path="/students/:id" element={<Navigate to="/app/students/:id" replace />} />
        <Route path="/leads" element={<Navigate to="/app/leads" replace />} />
        <Route path="/fees" element={<Navigate to="/app/fees" replace />} />
        <Route path="/approvals" element={<Navigate to="/app/approvals" replace />} />
        <Route path="/branches" element={<Navigate to="/app/branches" replace />} />
        <Route path="/users" element={<Navigate to="/app/users" replace />} />
        <Route path="/materials" element={<Navigate to="/app/materials" replace />} />
        <Route path="/expenses" element={<Navigate to="/app/expenses" replace />} />
        <Route path="/chat" element={<Navigate to="/app/chat" replace />} />
        <Route path="/profile" element={<Navigate to="/app/profile" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
