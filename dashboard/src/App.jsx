import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import Sidebar    from './components/Sidebar';
import Login      from './pages/Login';
import Register   from './pages/Register';
import Board      from './pages/Board';
import Stats      from './pages/Stats';
import Profile    from './pages/Profile';

function AppLayout({ children }) {
  return (
    <div className="app-layout">
      <Sidebar/>
      <main className="main-content">{children}</main>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login"    element={<Login/>}/>
          <Route path="/register" element={<Register/>}/>
          <Route path="/" element={
            <ProtectedRoute>
              <AppLayout><Board/></AppLayout>
            </ProtectedRoute>
          }/>
          <Route path="/stats" element={
            <ProtectedRoute>
              <AppLayout><Stats/></AppLayout>
            </ProtectedRoute>
          }/>
          <Route path="/profile" element={
            <ProtectedRoute>
              <AppLayout><Profile/></AppLayout>
            </ProtectedRoute>
          }/>
          <Route path="*" element={<Navigate to="/" replace/>}/>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
