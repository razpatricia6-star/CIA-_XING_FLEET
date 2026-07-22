import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import PrivateRoute from './components/PrivateRoute';
import Layout from './components/Layout';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Camions from './pages/Camions';
import Chauffeurs from './pages/Chauffeurs';
import Finances from './pages/Finances';
import Maintenances from './pages/Maintenances';
import Factures from './pages/Factures';
import GPS from './pages/GPS';
import SuiviGPS from './pages/SuiviGPS';

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/" element={<PrivateRoute><Layout /></PrivateRoute>}>
            <Route index             element={<Dashboard />} />
            <Route path="camions"      element={<Camions />} />
            <Route path="chauffeurs"   element={<Chauffeurs />} />
            <Route path="finances"     element={<Finances />} />
            <Route path="maintenances" element={<Maintenances />} />
            <Route path="factures"     element={<Factures />} />
            <Route path="gps"          element={<GPS />} />
            <Route path="suivi-gps"    element={<SuiviGPS />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;