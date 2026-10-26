import { BrowserRouter, Route, Routes, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import Layout from './components/Layout';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import ComingSoon from './pages/ComingSoon';
import Roster from './pages/Roster';
import Employees from './pages/Employees';
import Attendance from './pages/Attendance';
import Leave from './pages/Leave';
import Swaps from './pages/Swaps';
import MyRoster from './pages/MyRoster';
import Reports from './pages/Reports';

const MANAGEMENT = ['SUPERVISOR', 'HR_ADMIN', 'PLANT_MANAGER'];

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<Login />} />

          <Route element={<ProtectedRoute />}>
            <Route element={<Layout />}>
              <Route index element={<Dashboard />} />
              <Route path="my-roster" element={<MyRoster />} />
              <Route path="attendance" element={<Attendance />} />
              <Route path="leave" element={<Leave />} />
              <Route path="swaps" element={<Swaps />} />
              <Route element={<ProtectedRoute roles={MANAGEMENT} />}>
                <Route path="roster" element={<Roster />} />
                <Route path="employees" element={<Employees />} />
                <Route path="reports" element={<Reports />} />
              </Route>
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}