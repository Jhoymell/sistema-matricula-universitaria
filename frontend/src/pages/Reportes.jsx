import { useEffect, useState } from 'react';
import { api } from '../api/client.js';
import Aviso from '../components/Aviso.jsx';

/** Reportes institucionales del coordinador (RF-5.1 y RF-5.2). */
export default function Reportes() {
  const [ocupacion, setOcupacion] = useState(null);
  const [rendimiento, setRendimiento] = useState([]);
  const [auditoria, setAuditoria] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api.reporteOcupacion(), api.reporteRendimiento(), api.auditoria()])
      .then(([o, r, a]) => { setOcupacion(o); setRendimiento(r); setAuditoria(a.slice(0, 15)); })
      .catch((e) => setError(e.message));
  }, []);

  if (error) return <Aviso tipo="error">{error}</Aviso>;
  if (!ocupacion) return <p className="tenue">Generando reportes…</p>;

  const { resumen, filas, cuatrimestre } = ocupacion;

  return (
    <>
      <h1>Reportes Institucionales</h1>
      <p className="tenue">Cuatrimestre {cuatrimestre?.codigo ?? '—'}</p>

      <div className="indicadores">
        <div className="indicador"><div className="titulo">Secciones abiertas</div><div className="valor">{resumen.totalSecciones}</div></div>
        <div className="indicador"><div className="titulo">Cupos ofertados</div><div className="valor">{resumen.totalCupos}</div></div>
        <div className="indicador"><div className="titulo">Cupos ocupados</div><div className="valor">{resumen.totalOcupados}</div></div>
        <div className="indicador"><div className="titulo">Ocupación global</div><div className="valor">{resumen.ocupacionGlobal}%</div></div>
        <div className="indicador"><div className="titulo">Secciones llenas</div><div className="valor">{resumen.seccionesLlenas}</div></div>
      </div>

      <div className="tarjeta">
        <h2>Ocupación por sección</h2>
        <div className="tabla-scroll">
          <table>
            <thead>
              <tr><th>Curso</th><th>Sec.</th><th>Docente</th><th>Aula</th>
                  <th style={{ width: 200 }}>Ocupación</th><th>Disponibles</th></tr>
            </thead>
            <tbody>
              {filas.map((f) => (
                <tr key={f.seccionId}>
                  <td>{f.curso}</td>
                  <td>{f.seccion}</td>
                  <td>{f.docente}</td>
                  <td>{f.aula}</td>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '.5rem' }}>
                      <div className="barra-progreso" style={{ flex: 1 }}>
                        <div className={f.porcentajeOcupacion === 100 ? 'lleno' : ''}
                             style={{ width: `${f.porcentajeOcupacion}%` }} />
                      </div>
                      <span style={{ whiteSpace: 'nowrap' }}>{f.porcentajeOcupacion}%</span>
                    </div>
                  </td>
                  <td>
                    <span className={`etiqueta ${f.disponibles === 0 ? 'error' : f.disponibles <= 3 ? 'alerta' : 'ok'}`}>
                      {f.disponibles}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="tarjeta">
        <h2>Rendimiento académico por carrera</h2>
        <div className="tabla-scroll">
          <table>
            <thead>
              <tr><th>Carrera</th><th>Estudiantes</th><th>Promedio</th>
                  <th>Aprobados</th><th>Reprobados</th><th>Tasa de aprobación</th></tr>
            </thead>
            <tbody>
              {rendimiento.map((r) => (
                <tr key={r.codigo}>
                  <td><strong>{r.codigo}</strong> — {r.carrera}</td>
                  <td>{r.estudiantes}</td>
                  <td>{r.promedioGeneral ?? <span className="tenue">sin datos</span>}</td>
                  <td>{r.cursosAprobados}</td>
                  <td>{r.cursosReprobados}</td>
                  <td>{r.tasaAprobacion !== null
                    ? <span className={`etiqueta ${r.tasaAprobacion >= 70 ? 'ok' : 'alerta'}`}>{r.tasaAprobacion}%</span>
                    : <span className="tenue">—</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="tarjeta">
        <h2>Registro de auditoría (últimas {auditoria.length} operaciones)</h2>
        <div className="tabla-scroll">
          <table>
            <thead><tr><th>Fecha</th><th>Usuario</th><th>Rol</th><th>Acción</th><th>Detalle</th></tr></thead>
            <tbody>
              {auditoria.map((a) => (
                <tr key={a.id}>
                  <td style={{ whiteSpace: 'nowrap' }}>{new Date(a.creadoEn).toLocaleString('es-CR')}</td>
                  <td>{a.usuario?.nombreCompleto ?? '—'}</td>
                  <td><span className="etiqueta neutro">{a.usuario?.rol ?? '—'}</span></td>
                  <td>{a.accion}</td>
                  <td className="tenue">{a.detalle}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
