/**
 * src/components/ProtectedRoute.jsx
 * Redirects to /login if not authenticated.
 */
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function ProtectedRoute({ children }) {
  const { user, isLoading } = useAuth();
  if (isLoading) return <div className="auth-page"><div className="skeleton" style={{width:200,height:20}}/></div>;
  if (!user) return <Navigate to="/login" replace />;
  return children;
}
