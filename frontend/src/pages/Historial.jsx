import { useEffect, useState } from 'react';
import { api } from '../api/client.js';
import Aviso from '../components/Aviso.jsx';

const ETIQUETA = { APROBADO: 'ok', REPROBADO: 'error', MATRICULADO: 'neutro', RETIRADO: 'alerta' };

/**
 * Pantalla de historial academico (wireframe de la Figura 9). Centraliza en un
 * unico punto la informacion que en el sistema actual esta dispersa entre
 * departamentos, resolviendo uno de los problemas del enunciado.
 */
export default function Historial() {
  const [h, setH] = useState(null);
  const [error, setError] = useState('');
  const [descargando, setDescargando] = useState(false);

  useEffect(() => { api.historial().then(setH).catch((e) => setError(e.message)); }, []);

  const descargar = async () => {
    setDescargando(true);
    try { await api.descargarReporte(); }
    catch (e) { setError(e.message); }
    finally { setDescargando(false); }
  };

  if (error) return <Aviso tipo="error">{error}</Aviso>;
  if (!h) return <p className="tenue">Cargando historial…</p>;

  return (
    <>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1>Historial Académico</h1>
          <p className="tenue">
            {h.estudiante.nombreCompleto} · Carné {h.estudiante.carne} · {h.estudiante.carrera?.nombre}
          </p>
        </div>
        <button className="verde" onClick={descargar} disabled={descargando}>
          {descargando ? 'Generando…' : 'Descargar reporte PDF'}
        </button>
      </div>

      <div className="indicadores">
        <div className="indicador">
          <div className="titulo">Promedio acumulado</div>
          <div className="valor">{h.promedio ?? '—'}</div>
        </div>
        <div className="indicador">
          <div className="titulo">Créditos aprobados</div>
          <div className="valor">{h.creditosAprobados}</div>
        </div>
        <div className="indicador">
          <div className="titulo">Cursos aprobados</div>
          <div className="valor">{h.cursosAprobados}<span style={{ fontSize: '1rem', color: 'var(--texto-suave)' }}> / {h.totalCursos}</span></div>
        </div>
        <div className="indicador">
          <div className="titulo">Estado académico</div>
          <div className="valor" style={{ fontSize: '1.15rem', paddingTop: '.35rem' }}>
            <span className={`etiqueta ${h.estadoAcademico === 'ACTIVO' ? 'ok' : 'alerta'}`}>{h.estadoAcademico}</span>
          </div>
        </div>
      </div>

      {Object.entries(h.porCuatrimestre).map(([cuatri, filas]) => (
        <div className="tarjeta" key={cuatri}>
          <h2>{cuatri}</h2>
          <div className="tabla-scroll">
            <table>
              <thead>
                <tr><th>Código</th><th>Curso</th><th>Cr.</th><th>Docente</th><th>Nota</th><th>Estado</th></tr>
              </thead>
              <tbody>
                {filas.map((m) => (
                  <tr key={m.id}>
                    <td><strong>{m.seccion.curso.codigo}</strong></td>
                    <td>{m.seccion.curso.nombre}</td>
                    <td>{m.seccion.curso.creditos}</td>
                    <td>{m.seccion.docente?.nombreCompleto ?? '—'}</td>
                    <td>{m.notaFinal ?? <span className="tenue">pendiente</span>}</td>
                    <td><span className={`etiqueta ${ETIQUETA[m.estado]}`}>{m.estado}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ))}
    </>
  );
}
