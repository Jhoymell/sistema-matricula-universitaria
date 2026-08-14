import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../api/client.js';

const AuthContext = createContext(null);

/** Estado de sesion compartido. El token JWT es la unica fuente de identidad. */
export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(() => {
    const g = localStorage.getItem('usuario');
    return g ? JSON.parse(g) : null;
  });
  const [cargando, setCargando] = useState(Boolean(localStorage.getItem('token')));

  useEffect(() => {
    if (!localStorage.getItem('token')) { setCargando(false); return; }
    api.perfil()
      .then((u) => { setUsuario(u); localStorage.setItem('usuario', JSON.stringify(u)); })
      .catch(() => { localStorage.removeItem('token'); localStorage.removeItem('usuario'); setUsuario(null); })
      .finally(() => setCargando(false));
  }, []);

  const valor = useMemo(() => ({
    usuario,
    cargando,
    async iniciarSesion(correo, password) {
      const r = await api.login(correo, password);
      localStorage.setItem('token', r.token);
      localStorage.setItem('usuario', JSON.stringify(r.usuario));
      setUsuario(r.usuario);
      return r.usuario;
    },
    cerrarSesion() {
      localStorage.removeItem('token');
      localStorage.removeItem('usuario');
      setUsuario(null);
    },
    esEstudiante: usuario?.rol === 'ESTUDIANTE',
    esDocente: usuario?.rol === 'DOCENTE',
    esCoordinador: usuario?.rol === 'COORDINADOR',
  }), [usuario, cargando]);

  return <AuthContext.Provider value={valor}>{children}</AuthContext.Provider>;
}

export const useAuth = () => {
  const c = useContext(AuthContext);
  if (!c) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return c;
};
