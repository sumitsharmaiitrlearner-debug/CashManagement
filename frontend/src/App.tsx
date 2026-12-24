import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, homeFor, useAuth } from './context/AuthContext';
import Layout from './components/Layout';
import Protected from './components/ProtectedRoute';
import LoginPage from './pages/LoginPage';
import NewCollectionPage from './pages/NewCollectionPage';
import MyCollectionsPage from './pages/MyCollectionsPage';
import ApprovalsPage from './pages/ApprovalsPage';
import DashboardPage from './pages/DashboardPage';
import TransactionsPage from './pages/TransactionsPage';
import CategoriesPage from './pages/CategoriesPage';
import StaffPage from './pages/StaffPage';

function HomeRedirect() {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={homeFor(user.role)} replace />;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route element={<Protected><Layout /></Protected>}>
            <Route path="/" element={<HomeRedirect />} />
            <Route path="/collect" element={<NewCollectionPage />} />
            <Route path="/my" element={<MyCollectionsPage />} />
            <Route
              path="/approvals"
              element={<Protected roles={['MANAGER', 'ADMIN']}><ApprovalsPage /></Protected>}
            />
            <Route path="/dashboard" element={<Protected roles={['ADMIN']}><DashboardPage /></Protected>} />
            <Route path="/transactions" element={<Protected roles={['ADMIN']}><TransactionsPage /></Protected>} />
            <Route path="/categories" element={<Protected roles={['ADMIN']}><CategoriesPage /></Protected>} />
            <Route
              path="/staff"
              element={<Protected roles={['MANAGER', 'ADMIN']}><StaffPage /></Protected>}
            />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
