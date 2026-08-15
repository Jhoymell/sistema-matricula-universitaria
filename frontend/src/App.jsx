import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext.jsx';
import RutaProtegida from './components/RutaProtegida.jsx';

import Login from './pages/Login.jsx';
import Oferta from './pages/Oferta.jsx';
import MiMatricula from './pages/MiMatricula.jsx';
import Historial from './pages/Historial.jsx';
import MisSecciones from './pages/MisSecciones.jsx';
import GestionCursos from './pages/GestionCursos.jsx';
import GestionSecciones from './pages/GestionSecciones.jsx';
import GestionUsuarios from './pages/GestionUsuarios.jsx';
import Reportes from './pages/Reportes.jsx';
import PanelDemostracion from './pages/PanelDemostracion.jsx';

const INICIO = { ESTUDIANTE: '/oferta', DOCENTE: '/mis-secciones', COORDINADOR: '/coordinacion/reportes' };

export default function App() {
  const { usuario, cargando } = useAuth();
  if (cargando) return <div className="centrado"><p className="tenue">Cargando…</p></div>;

  return (
    <Routes>
      <Route path="/login" element={usuario ? <Navigate to={INICIO[usuario.rol]} replace /> : <Login />} />

      <Route path="/oferta" element={<RutaProtegida roles={['ESTUDIANTE']}><Oferta /></RutaProtegida>} />
      <Route path="/mi-matricula" element={<RutaProtegida roles={['ESTUDIANTE']}><MiMatricula /></RutaProtegida>} />
      <Route path="/historial" element={<RutaProtegida roles={['ESTUDIANTE']}><Historial /></RutaProtegida>} />

      <Route path="/mis-secciones" element={<RutaProtegida roles={['DOCENTE']}><MisSecciones /></RutaProtegida>} />

      <Route path="/coordinacion/cursos" element={<RutaProtegida roles={['COORDINADOR']}><GestionCursos /></RutaProtegida>} />
      <Route path="/coordinacion/secciones" element={<RutaProtegida roles={['COORDINADOR']}><GestionSecciones /></RutaProtegida>} />
      <Route path="/coordinacion/usuarios" element={<RutaProtegida roles={['COORDINADOR']}><GestionUsuarios /></RutaProtegida>} />
      <Route path="/coordinacion/reportes" element={<RutaProtegida roles={['COORDINADOR']}><Reportes /></RutaProtegida>} />

      <Route path="/demo" element={<RutaProtegida><PanelDemostracion /></RutaProtegida>} />

      <Route path="*" element={<Navigate to={usuario ? INICIO[usuario.rol] : '/login'} replace />} />
    </Routes>
  );
}
