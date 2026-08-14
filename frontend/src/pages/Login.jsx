import { useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../api/client.js';
import Aviso from '../components/Aviso.jsx';

/** Pantalla de inicio de sesion. Corresponde al wireframe de la Figura 7. */
export default function Login() {
  const { iniciarSesion } = useAuth();
  const [vista, setVista] = useState('login');   // login | recuperar | restablecer
  const [correo, setCorreo] = useState('');
  const [password, setPassword] = useState('');
  const [token, setToken] = useState('');
  const [nueva, setNueva] = useState('');
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');
  const [enviando, setEnviando] = useState(false);

  const manejar = (fn) => async (e) => {
    e.preventDefault();
    setError(''); setAviso(''); setEnviando(true);
    try { await fn(); } catch (err) { setError(err.message); } finally { setEnviando(false); }
  };

  const entrar = manejar(() => iniciarSesion(correo, password));

  const pedirCodigo = manejar(async () => {
    await api.recuperar(correo);
    setAviso('Si el correo está registrado, recibirá un código de recuperación. Revise la bandeja institucional.');
    setVista('restablecer');
  });

  const restablecer = manejar(async () => {
    await api.restablecer(token, nueva);
    setAviso('Contraseña restablecida. Ya puede iniciar sesión.');
    setVista('login'); setPassword('');
  });

  return (
    <div className="centrado">
      <div className="caja-login">
        <div style={{ textAlign: 'center', marginBottom: '1.2rem' }}>
          <h1 style={{ marginBottom: '.2rem' }}>Universidad del Pacífico</h1>
          <p className="tenue">Sistema de Matrícula Universitaria</p>
        </div>

        <div className="tarjeta">
          <Aviso tipo="error">{error}</Aviso>
          <Aviso tipo="exito">{aviso}</Aviso>

          {vista === 'login' && (
            <form onSubmit={entrar}>
              <h2>Iniciar sesión</h2>
              <div className="campo">
                <label htmlFor="correo">Correo institucional</label>
                <input id="correo" type="email" value={correo} autoComplete="username"
                       onChange={(e) => setCorreo(e.target.value)} required
                       placeholder="usuario@udp.ac.cr" />
              </div>
              <div className="campo">
                <label htmlFor="clave">Contraseña</label>
                <input id="clave" type="password" value={password} autoComplete="current-password"
                       onChange={(e) => setPassword(e.target.value)} required />
              </div>
              <button type="submit" disabled={enviando} style={{ width: '100%' }}>
                {enviando ? 'Verificando…' : 'Ingresar'}
              </button>
              <p className="derecha" style={{ marginBottom: 0 }}>
                <a href="#" onClick={(e) => { e.preventDefault(); setVista('recuperar'); setError(''); }}>
                  ¿Olvidó su contraseña?
                </a>
              </p>
            </form>
          )}

          {vista === 'recuperar' && (
            <form onSubmit={pedirCodigo}>
              <h2>Recuperar contraseña</h2>
              <p className="tenue">Le enviaremos un código a su correo institucional.</p>
              <div className="campo">
                <label htmlFor="c2">Correo institucional</label>
                <input id="c2" type="email" value={correo}
                       onChange={(e) => setCorreo(e.target.value)} required />
              </div>
              <div className="fila">
                <button type="submit" disabled={enviando}>Enviar código</button>
                <button type="button" className="gris" onClick={() => setVista('login')}>Volver</button>
              </div>
            </form>
          )}

          {vista === 'restablecer' && (
            <form onSubmit={restablecer}>
              <h2>Nueva contraseña</h2>
              <div className="campo">
                <label htmlFor="tk">Código recibido</label>
                <input id="tk" value={token} onChange={(e) => setToken(e.target.value)} required />
              </div>
              <div className="campo">
                <label htmlFor="np">Nueva contraseña (mínimo 8 caracteres)</label>
                <input id="np" type="password" value={nueva} minLength={8}
                       onChange={(e) => setNueva(e.target.value)} required />
              </div>
              <div className="fila">
                <button type="submit" disabled={enviando}>Restablecer</button>
                <button type="button" className="gris" onClick={() => setVista('login')}>Volver</button>
              </div>
            </form>
          )}
        </div>

        <div className="tarjeta" style={{ fontSize: '.8rem' }}>
          <strong style={{ color: 'var(--navy)' }}>Cuentas de demostración</strong>
          <table style={{ marginTop: '.5rem', fontSize: '.78rem' }}>
            <tbody>
              <tr><td>Estudiante</td><td>jlizano@udp.ac.cr</td><td>Estudiante123</td></tr>
              <tr><td>Docente</td><td>lrodriguez@udp.ac.cr</td><td>Docente123</td></tr>
              <tr><td>Coordinador</td><td>coordinador@udp.ac.cr</td><td>Coordinador123</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
