import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import Layout from './Layout.jsx';

/**
 * Refuerzo de RBAC en el cliente. Es una mejora de experiencia de usuario, no un
 * control de seguridad: la autorizacion real la impone el middleware `autorizar`
 * del backend, que valida cada peticion contra el rol del token.
 */
export default function RutaProtegida({ roles, children }) {
  const { usuario, cargando } = useAuth();

  if (cargando) return <div className="centrado"><p className="tenue">Cargando sesión…</p></div>;
  if (!usuario) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(usuario.rol)) {
    return (
      <Layout>
        <div className="aviso error">
          Su rol ({usuario.rol}) no tiene permiso para acceder a esta sección.
        </div>
      </Layout>
    );
  }
  return <Layout>{children}</Layout>;
}
