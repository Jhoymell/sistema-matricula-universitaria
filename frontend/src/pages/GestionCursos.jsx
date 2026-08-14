import { useEffect, useState, useCallback } from 'react';
import { api } from '../api/client.js';
import Aviso from '../components/Aviso.jsx';

/** Gestion del catalogo academico por el coordinador (RF-2.1). */
export default function GestionCursos() {
  const [cursos, setCursos] = useState([]);
  const [carreras, setCarreras] = useState([]);
  const [form, setForm] = useState({ codigo: '', nombre: '', creditos: 3, carreraId: '', prerrequisitos: [] });
  const [error, setError] = useState('');
  const [exito, setExito] = useState('');

  const cargar = useCallback(async () => {
    try {
      const [c, k] = await Promise.all([api.cursos(), api.carreras()]);
      setCursos(c); setCarreras(k);
      setForm((f) => ({ ...f, carreraId: f.carreraId || k[0]?.id || '' }));
    } catch (e) { setError(e.message); }
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  const crear = async (e) => {
    e.preventDefault(); setError(''); setExito('');
    try {
      await api.crearCurso({
        codigo: form.codigo.trim().toUpperCase(),
        nombre: form.nombre.trim(),
        creditos: Number(form.creditos),
        carreraId: Number(form.carreraId),
        prerrequisitos: form.prerrequisitos.map(Number),
      });
      setExito(`Curso ${form.codigo.toUpperCase()} creado.`);
      setForm({ codigo: '', nombre: '', creditos: 3, carreraId: form.carreraId, prerrequisitos: [] });
      await cargar();
    } catch (e) { setError(e.message); }
  };

  const eliminar = async (c) => {
    if (!window.confirm(`¿Eliminar el curso ${c.codigo}?`)) return;
    setError(''); setExito('');
    try { await api.eliminarCurso(c.id); setExito(`Curso ${c.codigo} eliminado.`); await cargar(); }
    catch (e) { setError(e.message); }
  };

  return (
    <>
      <h1>Catálogo de Cursos</h1>
      <Aviso tipo="error" alCerrar={() => setError('')}>{error}</Aviso>
      <Aviso tipo="exito" alCerrar={() => setExito('')}>{exito}</Aviso>

      <div className="tarjeta">
        <h2>Registrar nuevo curso</h2>
        <form onSubmit={crear}>
          <div className="fila">
            <div className="campo">
              <label>Código</label>
              <input value={form.codigo} required placeholder="ADS-301"
                     onChange={(e) => setForm({ ...form, codigo: e.target.value })} />
            </div>
            <div className="campo" style={{ flex: 3 }}>
              <label>Nombre del curso</label>
              <input value={form.nombre} required
                     onChange={(e) => setForm({ ...form, nombre: e.target.value })} />
            </div>
            <div className="campo">
              <label>Créditos</label>
              <input type="number" min={1} max={10} value={form.creditos} required
                     onChange={(e) => setForm({ ...form, creditos: e.target.value })} />
            </div>
            <div className="campo" style={{ flex: 2 }}>
              <label>Carrera</label>
              <select value={form.carreraId} onChange={(e) => setForm({ ...form, carreraId: e.target.value })}>
                {carreras.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
              </select>
            </div>
          </div>
          <div className="campo">
            <label>Prerrequisitos (mantenga Ctrl para seleccionar varios)</label>
            <select multiple size={4} value={form.prerrequisitos}
                    onChange={(e) => setForm({ ...form, prerrequisitos: [...e.target.selectedOptions].map((o) => o.value) })}>
              {cursos.map((c) => <option key={c.id} value={c.id}>{c.codigo} — {c.nombre}</option>)}
            </select>
          </div>
          <button type="submit">Crear curso</button>
        </form>
      </div>

      <div className="tarjeta">
        <h2>Cursos registrados ({cursos.length})</h2>
        <div className="tabla-scroll">
          <table>
            <thead>
              <tr><th>Código</th><th>Nombre</th><th>Cr.</th><th>Carrera</th><th>Prerrequisitos</th><th></th></tr>
            </thead>
            <tbody>
              {cursos.map((c) => (
                <tr key={c.id}>
                  <td><strong>{c.codigo}</strong></td>
                  <td>{c.nombre}</td>
                  <td>{c.creditos}</td>
                  <td>{c.carrera?.codigo}</td>
                  <td>{c.prerrequisitos?.length
                    ? c.prerrequisitos.map((p) => p.codigo).join(', ')
                    : <span className="tenue">ninguno</span>}</td>
                  <td><button className="pequeno rojo" onClick={() => eliminar(c)}>Eliminar</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
