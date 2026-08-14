import { useEffect, useState } from 'react';
import { api } from '../api/client.js';
import Aviso from '../components/Aviso.jsx';

const DIAS_CORTOS = { LUNES: 'Lu', MARTES: 'Ma', MIERCOLES: 'Mi', JUEVES: 'Ju', VIERNES: 'Vi', SABADO: 'Sa' };
const fmt = (hs = []) => hs.map((h) => `${DIAS_CORTOS[h.dia]} ${h.horaInicio}-${h.horaFin}`).join(' · ');

/** Vista del docente: secciones asignadas y registro de calificaciones (RF-4.2). */
export default function MisSecciones() {
  const [secciones, setSecciones] = useState(null);
  const [seleccion, setSeleccion] = useState(null);
  const [inscritos, setInscritos] = useState([]);
  const [notas, setNotas] = useState({});
  const [error, setError] = useState('');
  const [exito, setExito] = useState('');

  useEffect(() => { api.misSecciones().then(setSecciones).catch((e) => setError(e.message)); }, []);

  const abrir = async (s) => {
    setError(''); setExito(''); setSeleccion(s);
    try {
      const r = await api.inscritos(s.id);
      setInscritos(r.inscritos);
      setNotas(Object.fromEntries(r.inscritos.map((i) => [i.id, i.notaFinal ?? ''])));
    } catch (e) { setError(e.message); }
  };

  const guardar = async (matriculaId) => {
    setError(''); setExito('');
    const valor = Number(notas[matriculaId]);
    if (Number.isNaN(valor) || valor < 0 || valor > 100) { setError('La nota debe estar entre 0 y 100.'); return; }
    try {
      await api.registrarNota(matriculaId, valor);
      setExito('Calificación registrada.');
      await abrir(seleccion);
    } catch (e) { setError(e.message); }
  };

  if (!secciones) return <p className="tenue">Cargando…</p>;

  return (
    <>
      <h1>Mis Secciones</h1>
      <Aviso tipo="error" alCerrar={() => setError('')}>{error}</Aviso>
      <Aviso tipo="exito" alCerrar={() => setExito('')}>{exito}</Aviso>

      <div className="tarjeta">
        <div className="tabla-scroll">
          <table>
            <thead>
              <tr><th>Código</th><th>Curso</th><th>Sección</th><th>Horario</th><th>Aula</th>
                  <th>Inscritos</th><th></th></tr>
            </thead>
            <tbody>
              {secciones.map((s) => (
                <tr key={s.id}>
                  <td><strong>{s.curso.codigo}</strong></td>
                  <td>{s.curso.nombre}</td>
                  <td>{s.numero}</td>
                  <td style={{ whiteSpace: 'nowrap' }}>{fmt(s.horarios)}</td>
                  <td>{s.aula}</td>
                  <td>{s.cupoMaximo - s.cupoDisponible} / {s.cupoMaximo}</td>
                  <td><button className="pequeno" onClick={() => abrir(s)}>Ver estudiantes</button></td>
                </tr>
              ))}
              {secciones.length === 0 && (
                <tr><td colSpan={7} className="tenue" style={{ textAlign: 'center', padding: '1.5rem' }}>
                  No tiene secciones asignadas.
                </td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {seleccion && (
        <div className="tarjeta">
          <h2>{seleccion.curso.codigo} — sección {seleccion.numero}</h2>
          <p className="tenue">Registro y actualización de calificaciones (0 a 100; se aprueba con 70).</p>
          <div className="tabla-scroll">
            <table>
              <thead>
                <tr><th>Carné</th><th>Estudiante</th><th>Estado</th><th style={{ width: 120 }}>Nota</th><th></th></tr>
              </thead>
              <tbody>
                {inscritos.map((i) => (
                  <tr key={i.id}>
                    <td>{i.estudiante.carne}</td>
                    <td>{i.estudiante.nombreCompleto}</td>
                    <td><span className={`etiqueta ${i.estado === 'APROBADO' ? 'ok' : i.estado === 'REPROBADO' ? 'error' : 'neutro'}`}>{i.estado}</span></td>
                    <td>
                      <input type="number" min={0} max={100} step={0.01} value={notas[i.id] ?? ''}
                             onChange={(e) => setNotas({ ...notas, [i.id]: e.target.value })} />
                    </td>
                    <td><button className="pequeno verde" onClick={() => guardar(i.id)}>Guardar</button></td>
                  </tr>
                ))}
                {inscritos.length === 0 && (
                  <tr><td colSpan={5} className="tenue" style={{ textAlign: 'center', padding: '1.2rem' }}>
                    Aún no hay estudiantes inscritos en esta sección.
                  </td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  );
}
