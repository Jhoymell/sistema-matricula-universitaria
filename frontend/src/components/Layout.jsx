import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

const MENU = {
  ESTUDIANTE: [
    ['/oferta', 'Oferta Académica'],
    ['/mi-matricula', 'Mi Matrícula'],
    ['/historial', 'Historial'],
    ['/demo', 'Panel de Demostración'],
  ],
  DOCENTE: [
    ['/mis-secciones', 'Mis Secciones'],
    ['/demo', 'Panel de Demostración'],
  ],
  COORDINADOR: [
    ['/coordinacion/cursos', 'Cursos'],
    ['/coordinacion/secciones', 'Secciones y Horarios'],
    ['/coordinacion/usuarios', 'Usuarios'],
    ['/coordinacion/reportes', 'Reportes'],
    ['/demo', 'Panel de Demostración'],
  ],
};

export default function Layout({ children }) {
  const { usuario, cerrarSesion } = useAuth();
  const navegar = useNavigate();
  const enlaces = MENU[usuario?.rol] ?? [];

  return (
    <>
      <header className="barra-superior">
        <span className="marca">Sistema de Matrícula · Universidad del Pacífico</span>
        <div className="usuario">
          <span>{usuario?.nombreCompleto}</span>
          <span className="rol">{usuario?.rol}</span>
          <button className="pequeno gris"
                  onClick={() => { cerrarSesion(); navegar('/login'); }}>Salir</button>
        </div>
      </header>

      <div className="app">
        <nav className="menu-lateral">
          {enlaces.map(([ruta, texto]) => (
            <NavLink key={ruta} to={ruta}
                     className={({ isActive }) => (isActive ? 'activo' : '')}>{texto}</NavLink>
          ))}
        </nav>
        <main className="contenido">{children}</main>
      </div>
    </>
  );
}
