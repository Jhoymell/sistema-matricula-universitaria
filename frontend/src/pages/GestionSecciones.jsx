import { useEffect, useState, useCallback } from 'react';
import { api } from '../api/client.js';
import Aviso from '../components/Aviso.jsx';

const DIAS = ['LUNES', 'MARTES', 'MIERCOLES', 'JUEVES', 'VIERNES', 'SABADO'];
const DIAS_CORTOS = { LUNES: 'Lu', MARTES: 'Ma', MIERCOLES: 'Mi', JUEVES: 'Ju', VIERNES: 'Vi', SABADO: 'Sa' };
const fmt = (hs = []) => hs.map((h) => `${DIAS_CORTOS[h.dia]} ${h.horaInicio}-${h.horaFin}`).join(' · ');

/** Apertura de secciones, horarios y asignacion de docentes (RF-2.2). */
export default function GestionSecciones() {
  const [oferta, setOferta] = useState(null);
  const [cursos, setCursos] = useState([]);
  const [docentes, setDocentes] = useState([]);
  const [cuatrimestres, setCuatrimestres] = useState([]);
  const [form, setForm] = useState({
    cursoId: '', numero: '01', aula: '', cupoMaximo: 30, docenteId: '', cuatrimestreId: '',
    horarios: [{ dia: 'LUNES', horaInicio: '18:00', horaFin: '20:00' }],
  });
  const [error, setError] = useState('');
  const [exito, setExito] = useState('');

  const cargar = useCallback(async () => {
    try {
      const [o, c, d, q] = await Promise.all([api.oferta(), api.cursos(), api.docentes(), api.cuatrimestres()]);
      setOferta(o); setCursos(c); setDocentes(d); setCuatrimestres(q);
      setForm((f) => ({
        ...f,
        cursoId: f.cursoId || c[0]?.id || '',
        cuatrimestreId: f.cuatrimestreId || o.cuatrimestre.id,
      }));
    } catch (e) { setError(e.message); }
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  const cambiarHorario = (i, campo, valor) => {
    const hs = [...form.horarios]; hs[i] = { ...hs[i], [campo]: valor };
    setForm({ ...form, horarios: hs });
  };

  const crear = async (e) => {
    e.preventDefault(); setError(''); setExito('');
    try {
      await api.crearSeccion({
        cursoId: Number(form.cursoId), numero: form.numero.trim(), aula: form.aula.trim(),
        cupoMaximo: Number(form.cupoMaximo), cuatrimestreId: Number(form.cuatrimestreId),
        ...(form.docenteId ? { docenteId: Number(form.docenteId) } : {}),
        horarios: form.horarios,
      });
      setExito('Sección abierta correctamente.');
      await cargar();
    } catch (e) { setError(e.message); }
  };

  const asignar = async (seccionId, docenteId) => {
    setError(''); setExito('');
    if (!docenteId) return;
    try { await api.asignarDocente(seccionId, Number(docenteId)); setExito('Docente asignado.'); await cargar(); }
    catch (e) { setError(e.message); }
  };

  if (!oferta) return <p className="tenue">Cargando…</p>;

  return (
    <>
      <h1>Secciones y Horarios</h1>
      <p className="tenue">Cuatrimestre activo: {oferta.cuatrimestre.codigo}</p>

      <Aviso tipo="error" alCerrar={() => setError('')}>{error}</Aviso>
      <Aviso tipo="exito" alCerrar={() => setExito('')}>{exito}</Aviso>

      <div className="tarjeta">
        <h2>Abrir nueva sección</h2>
        <form onSubmit={crear}>
          <div className="fila">
            <div className="campo" style={{ flex: 3 }}>
              <label>Curso</label>
              <select value={form.cursoId} onChange={(e) => setForm({ ...form, cursoId: e.target.value })}>
                {cursos.map((c) => <option key={c.id} value={c.id}>{c.codigo} — {c.nombre}</option>)}
              </select>
            </div>
            <div className="campo"><label>Sección</label>
              <input value={form.numero} required onChange={(e) => setForm({ ...form, numero: e.target.value })} /></div>
            <div className="campo"><label>Aula</label>
              <input value={form.aula} required placeholder="LAB-3"
                     onChange={(e) => setForm({ ...form, aula: e.target.value })} /></div>
            <div className="campo"><label>Cupo</label>
              <input type="number" min={1} value={form.cupoMaximo}
                     onChange={(e) => setForm({ ...form, cupoMaximo: e.target.value })} /></div>
          </div>

          <div className="fila">
            <div className="campo" style={{ flex: 2 }}>
              <label>Docente</label>
              <select value={form.docenteId} onChange={(e) => setForm({ ...form, docenteId: e.target.value })}>
                <option value="">Sin asignar</option>
                {docentes.map((d) => <option key={d.id} value={d.id}>{d.nombreCompleto}</option>)}
              </select>
            </div>
            <div className="campo">
              <label>Cuatrimestre</label>
              <select value={form.cuatrimestreId} onChange={(e) => setForm({ ...form, cuatrimestreId: e.target.value })}>
                {cuatrimestres.map((q) => <option key={q.id} value={q.id}>{q.codigo}{q.activo ? ' (activo)' : ''}</option>)}
              </select>
            </div>
          </div>

          <label>Bloques de horario</label>
          {form.horarios.map((h, i) => (
            <div className="fila" key={i} style={{ marginBottom: '.5rem' }}>
              <select value={h.dia} onChange={(e) => cambiarHorario(i, 'dia', e.target.value)}>
                {DIAS.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
              <input type="time" value={h.horaInicio} onChange={(e) => cambiarHorario(i, 'horaInicio', e.target.value)} />
              <input type="time" value={h.horaFin} onChange={(e) => cambiarHorario(i, 'horaFin', e.target.value)} />
              <button type="button" className="pequeno rojo" disabled={form.horarios.length === 1}
                      onClick={() => setForm({ ...form, horarios: form.horarios.filter((_, j) => j !== i) })}>
                Quitar
              </button>
            </div>
          ))}
          <div className="fila" style={{ marginTop: '.8rem' }}>
            <button type="button" className="gris"
                    onClick={() => setForm({ ...form, horarios: [...form.horarios, { dia: 'MARTES', horaInicio: '18:00', horaFin: '20:00' }] })}>
              Agregar bloque
            </button>
            <button type="submit">Abrir sección</button>
          </div>
        </form>
      </div>

      <div className="tarjeta">
        <h2>Secciones del cuatrimestre activo ({oferta.secciones.length})</h2>
        <div className="tabla-scroll">
          <table>
            <thead>
              <tr><th>Curso</th><th>Sec.</th><th>Horario</th><th>Aula</th><th>Ocupación</th><th>Docente</th></tr>
            </thead>
            <tbody>
              {oferta.secciones.map((s) => {
                const ocupados = s.cupoMaximo - s.cupoDisponible;
                const pct = Math.round((ocupados / s.cupoMaximo) * 100);
                return (
                  <tr key={s.id}>
                    <td><strong>{s.curso.codigo}</strong><br /><span className="tenue">{s.curso.nombre}</span></td>
                    <td>{s.numero}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>{fmt(s.horarios)}</td>
                    <td>{s.aula}</td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '.5rem' }}>
                        <div className="barra-progreso" style={{ flex: 1 }}>
                          <div className={pct === 100 ? 'lleno' : ''} style={{ width: `${pct}%` }} />
                        </div>
                        <span className="tenue" style={{ whiteSpace: 'nowrap' }}>{ocupados}/{s.cupoMaximo}</span>
                      </div>
                    </td>
                    <td>
                      <select defaultValue={s.docenteId ?? ''} onChange={(e) => asignar(s.id, e.target.value)}>
                        <option value="">Sin asignar</option>
                        {docentes.map((d) => <option key={d.id} value={d.id}>{d.nombreCompleto}</option>)}
                      </select>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
