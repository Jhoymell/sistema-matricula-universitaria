import { useEffect, useState, useCallback } from 'react';
import { api } from '../api/client.js';
import Aviso from '../components/Aviso.jsx';

const DIAS_CORTOS = { LUNES: 'Lu', MARTES: 'Ma', MIERCOLES: 'Mi', JUEVES: 'Ju', VIERNES: 'Vi', SABADO: 'Sa' };
const fmt = (hs = []) => hs.map((h) => `${DIAS_CORTOS[h.dia]} ${h.horaInicio}-${h.horaFin}`).join(' · ');

/** Cursos matriculados en el cuatrimestre activo, con opcion de retiro (RF-3.4). */
export default function MiMatricula() {
  const [historial, setHistorial] = useState(null);
  const [cuatrimestre, setCuatrimestre] = useState(null);
  const [error, setError] = useState('');
  const [exito, setExito] = useState('');
  const [procesando, setProcesando] = useState(null);

  const cargar = useCallback(async () => {
    try {
      const [h, c] = await Promise.all([api.historial(), api.cuatrimestreActivo()]);
      setHistorial(h); setCuatrimestre(c);
    } catch (e) { setError(e.message); }
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  const retirar = async (m) => {
    if (!window.confirm(`¿Retirar ${m.seccion.curso.codigo}? El cupo quedará disponible para otro estudiante.`)) return;
    setError(''); setExito(''); setProcesando(m.id);
    try {
      await api.desmatricular(m.id);
      setExito(`Se retiró ${m.seccion.curso.codigo}. El registro permanece en su historial.`);
      await cargar();
    } catch (e) { setError(e.message); }
    finally { setProcesando(null); }
  };

  if (!historial) return <p className="tenue">Cargando…</p>;

  const activas = historial.matriculas.filter(
    (m) => m.estado === 'MATRICULADO' && m.seccion.cuatrimestreId === cuatrimestre?.id);
  const creditos = activas.reduce((t, m) => t + m.seccion.curso.creditos, 0);

  return (
    <>
      <h1>Mi Matrícula</h1>
      <p className="tenue">Cuatrimestre {cuatrimestre?.codigo ?? '—'}</p>

      <Aviso tipo="error" alCerrar={() => setError('')}>{error}</Aviso>
      <Aviso tipo="exito" alCerrar={() => setExito('')}>{exito}</Aviso>

      <div className="indicadores">
        <div className="indicador"><div className="titulo">Cursos matriculados</div><div className="valor">{activas.length}</div></div>
        <div className="indicador"><div className="titulo">Créditos del período</div><div className="valor">{creditos}</div></div>
        <div className="indicador"><div className="titulo">Límite permitido</div><div className="valor">18</div></div>
      </div>

      <div className="tarjeta">
        <h2>Cursos del período activo</h2>
        {activas.length === 0 ? (
          <p className="tenue">Aún no ha matriculado cursos en este cuatrimestre.</p>
        ) : (
          <div className="tabla-scroll">
            <table>
              <thead>
                <tr><th>Código</th><th>Curso</th><th>Cr.</th><th>Sección</th><th>Horario</th>
                    <th>Docente</th><th>Aula</th><th>Acción</th></tr>
              </thead>
              <tbody>
                {activas.map((m) => (
                  <tr key={m.id}>
                    <td><strong>{m.seccion.curso.codigo}</strong></td>
                    <td>{m.seccion.curso.nombre}</td>
                    <td>{m.seccion.curso.creditos}</td>
                    <td>{m.seccion.numero}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>{fmt(m.seccion.horarios)}</td>
                    <td>{m.seccion.docente?.nombreCompleto ?? '—'}</td>
                    <td>{m.seccion.aula}</td>
                    <td>
                      <button className="pequeno rojo" disabled={procesando === m.id}
                              onClick={() => retirar(m)}>
                        {procesando === m.id ? '…' : 'Retirar'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
