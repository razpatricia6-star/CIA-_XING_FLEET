import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function PrivateRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center',
      justifyContent: 'center', background: 'var(--bg-deep)', color: 'var(--text-secondary)' }}>
      Chargement...
    </div>
  );
  if (!user) return <Navigate to="/login" replace />;
  return children;
}
