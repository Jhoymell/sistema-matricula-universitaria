import { useEffect, useState } from 'react';
import { api } from '../api/client.js';
import Aviso from '../components/Aviso.jsx';

/** Alta de cuentas por el coordinador (RF-1.1). El hash de la contrasena lo
 *  aplica UsuarioFactory en el backend; el cliente nunca la manipula. */
export default function GestionUsuarios() {
  const [carreras, setCarreras] = useState([]);
  const [form, setForm] = useState({
    rol: 'ESTUDIANTE', nombreCompleto: '', correoInstitucional: '', password: '',
    carne: '', carreraId: '', codigoDocente: '', especialidad: '', departamento: '',
  });
  const [error, setError] = useState('');
  const [exito, setExito] = useState('');

  useEffect(() => {
    api.carreras().then((c) => { setCarreras(c); setForm((f) => ({ ...f, carreraId: c[0]?.id ?? '' })); })
       .catch((e) => setError(e.message));
  }, []);

  const enviar = async (e) => {
    e.preventDefault(); setError(''); setExito('');
    const base = {
      rol: form.rol, nombreCompleto: form.nombreCompleto.trim(),
      correoInstitucional: form.correoInstitucional.trim().toLowerCase(), password: form.password,
    };
    const extra = form.rol === 'ESTUDIANTE'
      ? { carne: form.carne.trim(), carreraId: Number(form.carreraId) }
      : form.rol === 'DOCENTE'
        ? { codigoDocente: form.codigoDocente.trim(), especialidad: form.especialidad.trim() }
        : { departamento: form.departamento.trim() };

    try {
      const u = await api.crearUsuario({ ...base, ...extra });
      setExito(`Usuario ${u.nombreCompleto} creado con rol ${u.rol}.`);
      setForm({ ...form, nombreCompleto: '', correoInstitucional: '', password: '', carne: '', codigoDocente: '' });
    } catch (e) { setError(e.message); }
  };

  return (
    <>
      <h1>Usuarios y Roles</h1>
      <Aviso tipo="error" alCerrar={() => setError('')}>{error}</Aviso>
      <Aviso tipo="exito" alCerrar={() => setExito('')}>{exito}</Aviso>

      <div className="tarjeta" style={{ maxWidth: 720 }}>
        <h2>Registrar cuenta</h2>
        <form onSubmit={enviar}>
          <div className="fila">
            <div className="campo">
              <label>Rol</label>
              <select value={form.rol} onChange={(e) => setForm({ ...form, rol: e.target.value })}>
                <option value="ESTUDIANTE">Estudiante</option>
                <option value="DOCENTE">Docente</option>
                <option value="COORDINADOR">Coordinador Académico</option>
              </select>
            </div>
            <div className="campo" style={{ flex: 2 }}>
              <label>Nombre completo</label>
              <input value={form.nombreCompleto} required
                     onChange={(e) => setForm({ ...form, nombreCompleto: e.target.value })} />
            </div>
          </div>

          <div className="fila">
            <div className="campo" style={{ flex: 2 }}>
              <label>Correo institucional</label>
              <input type="email" value={form.correoInstitucional} required placeholder="usuario@udp.ac.cr"
                     onChange={(e) => setForm({ ...form, correoInstitucional: e.target.value })} />
            </div>
            <div className="campo">
              <label>Contraseña temporal (mín. 8)</label>
              <input type="text" minLength={8} value={form.password} required
                     onChange={(e) => setForm({ ...form, password: e.target.value })} />
            </div>
          </div>

          {form.rol === 'ESTUDIANTE' && (
            <div className="fila">
              <div className="campo"><label>Carné</label>
                <input value={form.carne} required onChange={(e) => setForm({ ...form, carne: e.target.value })} /></div>
              <div className="campo" style={{ flex: 2 }}><label>Carrera</label>
                <select value={form.carreraId} onChange={(e) => setForm({ ...form, carreraId: e.target.value })}>
                  {carreras.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
                </select></div>
            </div>
          )}

          {form.rol === 'DOCENTE' && (
            <div className="fila">
              <div className="campo"><label>Código docente</label>
                <input value={form.codigoDocente} required
                       onChange={(e) => setForm({ ...form, codigoDocente: e.target.value })} /></div>
              <div className="campo" style={{ flex: 2 }}><label>Especialidad</label>
                <input value={form.especialidad}
                       onChange={(e) => setForm({ ...form, especialidad: e.target.value })} /></div>
            </div>
          )}

          {form.rol === 'COORDINADOR' && (
            <div className="campo"><label>Departamento</label>
              <input value={form.departamento} required
                     onChange={(e) => setForm({ ...form, departamento: e.target.value })} /></div>
          )}

          <button type="submit">Crear usuario</button>
        </form>
      </div>
    </>
  );
}
