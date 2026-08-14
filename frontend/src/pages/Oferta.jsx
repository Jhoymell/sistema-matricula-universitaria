import { useEffect, useState, useCallback } from 'react';
import { api } from '../api/client.js';
import Aviso from '../components/Aviso.jsx';

const DIAS_CORTOS = { LUNES: 'Lu', MARTES: 'Ma', MIERCOLES: 'Mi', JUEVES: 'Ju', VIERNES: 'Vi', SABADO: 'Sa' };
const formatoHorario = (hs = []) =>
  hs.map((h) => `${DIAS_CORTOS[h.dia]} ${h.horaInicio}-${h.horaFin}`).join(' · ') || 'Sin horario';

/**
 * Pantalla de matricula de cursos. Corresponde al wireframe de la Figura 8.
 * Cada seccion llega del backend anotada con `matriculable` y los `motivos` del
 * rechazo, de modo que el estudiante ve el impedimento antes de intentar
 * matricularse, tal como exige el diseno de interfaces.
 */
export default function Oferta() {
  const [datos, setDatos] = useState(null);
  const [busqueda, setBusqueda] = useState('');
  const [error, setError] = useState('');
  const [exito, setExito] = useState('');
  const [procesando, setProcesando] = useState(null);

  const cargar = useCallback(async () => {
    try { setDatos(await api.oferta()); }
    catch (e) { setError(e.message); }
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  const matricular = async (seccion) => {
    setError(''); setExito(''); setProcesando(seccion.id);
    try {
      await api.matricular(seccion.id);
      setExito(`Matrícula confirmada en ${seccion.curso.codigo} — sección ${seccion.numero}.`);
      await cargar();
    } catch (e) { setError(e.message); }
    finally { setProcesando(null); }
  };

  if (error && !datos) return <Aviso tipo="error">{error}</Aviso>;
  if (!datos) return <p className="tenue">Cargando oferta académica…</p>;

  const { cuatrimestre, secciones } = datos;
  const cierre = new Date(cuatrimestre.finMatricula).toLocaleDateString('es-CR');
  const filtro = busqueda.trim().toLowerCase();
  const visibles = secciones.filter((s) =>
    !filtro || s.curso.codigo.toLowerCase().includes(filtro) || s.curso.nombre.toLowerCase().includes(filtro));

  return (
    <>
      <h1>Oferta Académica</h1>
      <div className="aviso">
        Período activo: <strong>{cuatrimestre.codigo}</strong> · Cierre de matrícula: {cierre}
      </div>

      <Aviso tipo="error" alCerrar={() => setError('')}>{error}</Aviso>
      <Aviso tipo="exito" alCerrar={() => setExito('')}>{exito}</Aviso>

      <div className="tarjeta">
        <div className="campo" style={{ marginBottom: '1rem' }}>
          <label htmlFor="buscar">Buscar curso por código o nombre</label>
          <input id="buscar" value={busqueda} onChange={(e) => setBusqueda(e.target.value)}
                 placeholder="Ej.: ADS-201 o Análisis" />
        </div>

        <div className="tabla-scroll">
          <table>
            <thead>
              <tr>
                <th>Código</th><th>Curso</th><th>Cr.</th><th>Sección</th>
                <th>Horario</th><th>Docente</th><th>Aula</th><th>Cupo</th><th>Acción</th>
              </tr>
            </thead>
            <tbody>
              {visibles.map((s) => {
                const motivo = s.motivos?.[0];
                return (
                  <tr key={s.id}>
                    <td><strong>{s.curso.codigo}</strong></td>
                    <td>{s.curso.nombre}</td>
                    <td>{s.curso.creditos}</td>
                    <td>{s.numero}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>{formatoHorario(s.horarios)}</td>
                    <td>{s.docente?.nombreCompleto ?? <span className="tenue">Sin asignar</span>}</td>
                    <td>{s.aula}</td>
                    <td>
                      <span className={`etiqueta ${s.cupoDisponible === 0 ? 'error' : s.cupoDisponible <= 3 ? 'alerta' : 'ok'}`}>
                        {s.cupoDisponible}/{s.cupoMaximo}
                      </span>
                    </td>
                    <td>
                      {s.matriculable ? (
                        <button className="pequeno" disabled={procesando === s.id}
                                onClick={() => matricular(s)}>
                          {procesando === s.id ? '…' : 'Agregar'}
                        </button>
                      ) : (
                        <span title={motivo?.mensaje} className="etiqueta error" style={{ cursor: 'help' }}>
                          {{
                            CHOQUE_HORARIO: 'Choque',
                            CUPO_AGOTADO: 'Sin cupo',
                            PRERREQUISITO_NO_CUMPLIDO: 'Prerrequisito',
                            REGLA_NEGOCIO: 'No elegible',
                          }[motivo?.codigo] ?? 'Bloqueado'}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
              {visibles.length === 0 && (
                <tr><td colSpan={9} className="tenue" style={{ textAlign: 'center', padding: '1.5rem' }}>
                  No se encontraron cursos con ese criterio.
                </td></tr>
              )}
            </tbody>
          </table>
        </div>

        <p className="tenue" style={{ marginTop: '.9rem', marginBottom: 0 }}>
          Las secciones bloqueadas muestran el motivo al posicionar el cursor sobre la etiqueta.
          Los cupos se actualizan en tiempo real.
        </p>
      </div>
    </>
  );
}
