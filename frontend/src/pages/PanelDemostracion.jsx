import { useEffect, useState, useCallback } from 'react';
import { api } from '../api/client.js';
import Aviso from '../components/Aviso.jsx';

/**
 * Panel de demostración para la defensa del proyecto.
 *
 * Hace observable, desde el navegador, el funcionamiento interno de la
 * arquitectura: el control de concurrencia y los cuatro patrones de diseño.
 * Consume los endpoints de instrumentación que solo existen fuera de producción.
 */
export default function PanelDemostracion() {
  const [error, setError] = useState('');
  const [escenario, setEscenario] = useState(null);
  const [preparacion, setPreparacion] = useState(null);
  const [carrera, setCarrera] = useState(null);
  const [corriendo, setCorriendo] = useState(false);
  const [pulso, setPulso] = useState(0);   // señal para refrescar la vista de observadores

  const cargarEscenario = useCallback(async () => {
    try {
      const [e, p] = await Promise.all([api.demoEstado(), api.demoPreparar()]);
      setEscenario(e); setPreparacion(p);
    } catch (e) { setError(e.message); }
  }, []);

  useEffect(() => { cargarEscenario(); }, [cargarEscenario]);

  const reiniciar = async () => {
    setError(''); setCarrera(null);
    try { await api.demoReiniciar(); await cargarEscenario(); }
    catch (e) { setError(e.message); }
  };

  const lanzarCarrera = async () => {
    setError(''); setCorriendo(true); setCarrera(null);
    try {
      await api.demoReiniciar();
      const r = await api.demoConcurrencia(preparacion.seccionId, preparacion.competidores);
      setCarrera(r);
      await cargarEscenario();
      setPulso((n) => n + 1);   // los observadores ya reaccionaron: se recargan solos
    } catch (e) { setError(e.message); }
    finally { setCorriendo(false); }
  };

  return (
    <>
      <h1>Panel de Demostración</h1>
      <p className="tenue">
        Instrumentación para la defensa del proyecto. Solo disponible fuera del entorno de producción.
      </p>
      <Aviso tipo="error" alCerrar={() => setError('')}>{error}</Aviso>

      <SeccionConcurrencia
        escenario={escenario} carrera={carrera} corriendo={corriendo}
        onLanzar={lanzarCarrera} onReiniciar={reiniciar}
      />
      <SeccionStrategy onError={setError} />
      <SeccionObserver onError={setError} pulso={pulso} />
      <SeccionRepository onError={setError} />
      <SeccionFactory onError={setError} />
    </>
  );
}

/* ================================================================= 1. CONCURRENCIA */
function SeccionConcurrencia({ escenario, carrera, corriendo, onLanzar, onReiniciar }) {
  const s = escenario?.seccion;
  const ganador = carrera?.find((r) => r.ok);
  const perdedor = carrera?.find((r) => !r.ok);

  return (
    <div className="tarjeta" style={{ borderLeft: '5px solid var(--rojo)' }}>
      <h2>1 · Control de concurrencia — dos solicitudes por el último cupo</h2>
      <p className="tenue" style={{ marginTop: 0 }}>
        El navegador obtiene un token para cada estudiante y dispara <strong>dos peticiones HTTP
        reales y simultáneas</strong> a <code>POST /api/matriculas</code> sobre la misma sección.
        No hay simulación: compiten por la misma fila de la base de datos.
      </p>

      {s && (
        <div className="indicadores" style={{ marginTop: '1rem' }}>
          <div className="indicador">
            <div className="titulo">Sección en disputa</div>
            <div className="valor" style={{ fontSize: '1.05rem', paddingTop: '.4rem' }}>{s.curso}</div>
          </div>
          <div className="indicador">
            <div className="titulo">Cupo disponible</div>
            <div className="valor" style={{ color: s.cupoDisponible === 0 ? 'var(--rojo)' : 'var(--verde)' }}>
              {s.cupoDisponible} / {s.cupoMaximo}
            </div>
          </div>
          <div className="indicador">
            <div className="titulo">Inscritos</div>
            <div className="valor">{escenario.inscritos.length}</div>
          </div>
        </div>
      )}

      <div className="fila" style={{ marginBottom: '1rem' }}>
        <button className="rojo" onClick={onLanzar} disabled={corriendo || !escenario?.disponible}
                style={{ flex: 2, padding: '.75rem', fontSize: '.95rem' }}>
          {corriendo ? 'Ejecutando…' : '⚡ Lanzar 2 solicitudes simultáneas'}
        </button>
        <button className="gris" onClick={onReiniciar} disabled={corriendo}>Reiniciar escenario</button>
      </div>

      {carrera && (
        <>
          <div className="fila" style={{ alignItems: 'stretch' }}>
            {carrera.map((r) => (
              <div key={r.etiqueta} style={{
                flex: 1, minWidth: 260, padding: '.9rem 1.1rem', borderRadius: 'var(--radio)',
                border: `2px solid ${r.ok ? 'var(--verde)' : 'var(--rojo)'}`,
                background: r.ok ? 'var(--verde-claro)' : '#fdecea',
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong style={{ color: r.ok ? 'var(--verde)' : 'var(--rojo)' }}>{r.etiqueta}</strong>
                  <span className={`etiqueta ${r.ok ? 'ok' : 'error'}`}>HTTP {r.estado}</span>
                </div>
                <div style={{ fontSize: '.85rem', margin: '.4rem 0' }}>{r.estudiante}</div>
                <div style={{ fontSize: '.82rem', marginTop: '.5rem' }}>
                  {r.ok
                    ? <><strong>Matrícula registrada.</strong> Estado: {r.cuerpo.estado}</>
                    : <><strong>{r.cuerpo?.error?.codigo}</strong><br />{r.cuerpo?.error?.mensaje}</>}
                </div>
                <div className="tenue" style={{ fontSize: '.76rem', marginTop: '.6rem' }}>
                  enviada en +{r.enviadoEnMs} ms · respondida en +{r.respondidoEnMs} ms
                </div>
              </div>
            ))}
          </div>

          <div className="aviso exito" style={{ marginTop: '1rem' }}>
            <strong>Resultado:</strong>{' '}
            {ganador && perdedor
              ? <>exactamente una matrícula se registró ({ganador.estudiante}) y la otra recibió{' '}
                 <code>{perdedor.cuerpo?.error?.codigo}</code>. El cupo quedó en{' '}
                 <strong>{escenario?.seccion?.cupoDisponible}</strong>, nunca negativo, y la sección
                 tiene <strong>{escenario?.inscritos.length}</strong> inscrito. No hubo sobresuscripción.</>
              : 'ambas respuestas fueron iguales — revise que el escenario se haya reiniciado.'}
          </div>

          <details style={{ marginTop: '.8rem' }}>
            <summary style={{ cursor: 'pointer', color: 'var(--azul)', fontSize: '.88rem' }}>
              Ver qué ocurrió por dentro
            </summary>
            <ol style={{ fontSize: '.86rem', lineHeight: 1.7, marginTop: '.6rem' }}>
              <li>Ambas peticiones pasan las reglas del patrón <strong>Strategy</strong>: en ese
                  momento las dos ven <code>cupoDisponible = 1</code>.</li>
              <li>La primera transacción bloquea la fila de la sección con
                  <code> SELECT … FOR UPDATE</code>.</li>
              <li>La segunda intenta el mismo bloqueo y <strong>queda en espera</strong>: no lee
                  datos obsoletos.</li>
              <li>La primera inserta la matrícula, decrementa el cupo a 0 y confirma la transacción.</li>
              <li>La segunda despierta, lee el contador <strong>ya actualizado</strong> y lanza
                  <code> CupoAgotadoError</code> → HTTP 409.</li>
              <li>El decremento condicional (<code>WHERE cupoDisponible &gt; 0</code>) y la
                  restricción <code>CHECK</code> del esquema son la segunda y tercera barrera.</li>
            </ol>
          </details>
        </>
      )}
    </div>
  );
}

/* ================================================================= 2. STRATEGY */
function SeccionStrategy({ onError }) {
  const [info, setInfo] = useState(null);
  const [estudiantes, setEstudiantes] = useState([]);
  const [secciones, setSecciones] = useState([]);
  const [estudianteId, setEstudianteId] = useState('');
  const [seccionId, setSeccionId] = useState('');
  const [resultado, setResultado] = useState(null);

  useEffect(() => {
    (async () => {
      try {
        const [i, oferta, ests] = await Promise.all([
          api.demoStrategy(), api.oferta(), api.demoEstudiantes(),
        ]);
        setInfo(i);
        setSecciones(oferta.secciones);
        setSeccionId(oferta.secciones[0]?.id ?? '');
        setEstudiantes(ests);
        setEstudianteId(ests[0]?.id ?? '');
      } catch (e) { onError(e.message); }
    })();
  }, [onError]);

  const evaluar = async () => {
    setResultado(null);
    try { setResultado(await api.demoEvaluarReglas(Number(estudianteId), Number(seccionId))); }
    catch (e) { onError(e.message); }
  };

  return (
    <div className="tarjeta" style={{ borderLeft: '5px solid var(--verde)' }}>
      <h2>2 · Patrón Strategy — las reglas académicas</h2>
      <p className="tenue" style={{ marginTop: 0 }}>
        <code>ServicioValidacion</code> es el contexto: recorre las reglas sin conocer la lógica de
        ninguna. Agregar una regla nueva no obliga a modificar ninguna clase existente.
      </p>

      {info && (
        <div className="tabla-scroll" style={{ marginBottom: '1rem' }}>
          <table>
            <thead><tr><th>#</th><th>Estrategia concreta</th><th>Archivo</th></tr></thead>
            <tbody>
              {info.reglas.map((r) => (
                <tr key={r.nombre}>
                  <td>{r.orden}</td>
                  <td><strong>{r.nombre}</strong></td>
                  <td className="tenue" style={{ fontSize: '.8rem' }}>{r.archivo}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="fila">
        <div className="campo" style={{ flex: 2 }}>
          <label>Estudiante</label>
          <select value={estudianteId} onChange={(e) => { setEstudianteId(e.target.value); setResultado(null); }}>
            {estudiantes.map((e) => (
              <option key={e.id} value={e.id}>
                {e.nombre} — aprobados: {e.cursosAprobados.join(', ') || 'ninguno'}
              </option>
            ))}
          </select>
        </div>
        <div className="campo" style={{ flex: 2 }}>
          <label>Sección</label>
          <select value={seccionId} onChange={(e) => { setSeccionId(e.target.value); setResultado(null); }}>
            {secciones.map((s) => (
              <option key={s.id} value={s.id}>{s.curso.codigo} — {s.curso.nombre} · sec {s.numero}</option>
            ))}
          </select>
        </div>
        <div className="campo" style={{ flex: 0, minWidth: 160, display: 'flex', alignItems: 'flex-end' }}>
          <button className="verde" onClick={evaluar} disabled={!estudianteId || !seccionId}>
            Evaluar las {info?.reglas.length ?? 5} reglas
          </button>
        </div>
      </div>

      {resultado && (
        <>
          <div className="aviso" style={{ marginTop: '.6rem' }}>
            <strong>{resultado.estudiante}</strong> → {resultado.seccion} · aprobados:{' '}
            {resultado.contexto.cursosAprobados.join(', ') || 'ninguno'} · matriculados:{' '}
            {resultado.contexto.seccionesMatriculadas.join(', ') || 'ninguno'}
          </div>
          <div className="tabla-scroll">
            <table>
              <thead><tr><th>Regla (estrategia)</th><th>Veredicto</th><th>Motivo</th><th>Tiempo</th></tr></thead>
              <tbody>
                {resultado.veredictos.map((v) => (
                  <tr key={v.regla}>
                    <td><strong>{v.regla}</strong></td>
                    <td><span className={`etiqueta ${v.paso ? 'ok' : 'error'}`}>
                      {v.paso ? 'CUMPLE' : v.codigo}</span></td>
                    <td style={{ fontSize: '.84rem' }}>{v.mensaje}</td>
                    <td className="tenue">{v.micros.toFixed(0)} µs</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className={`aviso ${resultado.matriculable ? 'exito' : 'error'}`} style={{ marginTop: '.8rem' }}>
            {resultado.matriculable
              ? 'Todas las reglas se cumplen: la matrícula procedería.'
              : 'Al menos una regla falla. En el flujo real el servicio se detiene en la primera y devuelve ese motivo específico al estudiante.'}
          </div>
        </>
      )}
    </div>
  );
}

/* ================================================================= 3. OBSERVER */
function SeccionObserver({ onError, pulso }) {
  const [d, setD] = useState(null);
  const cargar = useCallback(async () => {
    try { setD(await api.demoObserver()); } catch (e) { onError(e.message); }
  }, [onError]);
  // Se recarga al montar y cada vez que la prueba de concurrencia publica eventos.
  useEffect(() => { cargar(); }, [cargar, pulso]);

  return (
    <div className="tarjeta" style={{ borderLeft: '5px solid var(--azul)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2 style={{ marginBottom: 0 }}>3 · Patrón Observer — eventos de dominio</h2>
        <button className="pequeno gris" onClick={cargar}>Actualizar</button>
      </div>
      <p className="tenue">
        <code>ServicioMatricula</code> publica eventos <strong>sin saber quién escucha</strong>.
        Los observadores se suscriben por su cuenta.
      </p>

      {d && (
        <>
          <div className="tabla-scroll" style={{ marginBottom: '1rem' }}>
            <table>
              <thead><tr><th>Evento de dominio</th><th>Observadores suscritos</th></tr></thead>
              <tbody>
                {d.eventos.map((e) => (
                  <tr key={e.nombre}>
                    <td><strong>{e.nombre}</strong></td>
                    <td><span className={`etiqueta ${e.observadores ? 'ok' : 'neutro'}`}>
                      {e.observadores}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <h3 style={{ fontSize: '.95rem' }}>Observador 1 — notificación por correo</h3>
          {d.bandejaCorreo.length === 0
            ? <p className="tenue">Sin correos todavía. Ejecute la prueba de concurrencia y actualice.</p>
            : (
              <div className="tabla-scroll">
                <table>
                  <thead><tr><th>Para</th><th>Asunto</th></tr></thead>
                  <tbody>
                    {d.bandejaCorreo.map((c, i) => (
                      <tr key={i}><td>{c.para}</td><td>{c.asunto}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

          <h3 style={{ fontSize: '.95rem', marginTop: '1rem' }}>Observador 2 — registro de auditoría</h3>
          <div className="tabla-scroll">
            <table>
              <thead><tr><th>Fecha</th><th>Usuario</th><th>Acción</th><th>Detalle</th></tr></thead>
              <tbody>
                {d.auditoria.map((a, i) => (
                  <tr key={i}>
                    <td style={{ whiteSpace: 'nowrap' }}>{new Date(a.creadoEn).toLocaleTimeString('es-CR')}</td>
                    <td>{a.usuario}</td>
                    <td><span className="etiqueta neutro">{a.accion}</span></td>
                    <td className="tenue">{a.detalle}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="tenue" style={{ marginTop: '.7rem', marginBottom: 0 }}>
            Ninguno de estos dos observadores es conocido por <code>ServicioMatricula</code>.
            Agregar un tercero no requeriría modificarlo.
          </p>
        </>
      )}
    </div>
  );
}

/* ================================================================= 4. REPOSITORY */
function SeccionRepository({ onError }) {
  const [d, setD] = useState(null);
  useEffect(() => {
    api.demoRepository().then(setD).catch((e) => onError(e.message));
  }, [onError]);

  return (
    <div className="tarjeta" style={{ borderLeft: '5px solid var(--naranja)' }}>
      <h2>4 · Patrón Repository — aislamiento de la persistencia</h2>
      {d && (
        <>
          <p className="tenue" style={{ marginTop: 0 }}>{d.proposito}</p>
          <div className="aviso exito"><strong>Evidencia real:</strong> {d.evidencia}</div>

          <div className="tabla-scroll">
            <table>
              <thead><tr><th>Repositorio</th><th>Modelo</th><th>Consultas propias del dominio</th></tr></thead>
              <tbody>
                {d.repositorios.map((r) => (
                  <tr key={r.nombre}>
                    <td><strong>{r.nombre}</strong></td>
                    <td>{r.modelo}</td>
                    <td style={{ fontSize: '.8rem' }}>
                      {r.metodosEspecificos.length
                        ? r.metodosEspecificos.map((m) => (
                            <code key={m} style={{ marginRight: 6, display: 'inline-block', marginBottom: 3 }}>{m}</code>
                          ))
                        : <span className="tenue">solo las heredadas de RepositorioBase</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {d.ejemploConsulta && (
            <>
              <h3 style={{ fontSize: '.95rem', marginTop: '1rem' }}>Ejemplo de consulta</h3>
              <pre style={{ background: '#f4f5f7', padding: '.8rem 1rem', borderRadius: 6,
                            fontSize: '.8rem', overflowX: 'auto', borderLeft: '3px solid var(--naranja)' }}>
{`${d.ejemploConsulta.metodo}
→ ${JSON.stringify(d.ejemploConsulta.resultado, null, 2)}`}
              </pre>
              <p className="tenue" style={{ marginBottom: 0 }}>
                El servicio que invoca este método no sabe que debajo hay SQL, ni cuál motor lo ejecuta.
              </p>
            </>
          )}
        </>
      )}
    </div>
  );
}

/* ================================================================= 5. FACTORY */
function SeccionFactory({ onError }) {
  const [rol, setRol] = useState('ESTUDIANTE');
  const [completo, setCompleto] = useState(true);
  const [r, setR] = useState(null);

  const ejemplos = {
    ESTUDIANTE: { nombreCompleto: 'María Solís Rojas', correoInstitucional: 'msolis@udp.ac.cr',
                  password: 'Estudiante123', carne: 'B99999', carreraId: 1 },
    DOCENTE: { nombreCompleto: 'Pedro Ruiz Mora', correoInstitucional: 'pruiz@udp.ac.cr',
               password: 'Docente123', codigoDocente: 'DOC-099', especialidad: 'Compiladores' },
    COORDINADOR: { nombreCompleto: 'Laura Vega Chaves', correoInstitucional: 'lvega@udp.ac.cr',
                   password: 'Coordinador123', departamento: 'Escuela de Ingeniería' },
  };

  const construir = async () => {
    const base = { ...ejemplos[rol] };
    if (!completo) {   // se omiten los campos obligatorios del subtipo
      delete base.carne; delete base.carreraId; delete base.codigoDocente; delete base.departamento;
    }
    try { setR(await api.demoFactory(rol, base)); } catch (e) { onError(e.message); }
  };

  return (
    <div className="tarjeta" style={{ borderLeft: '5px solid var(--navy)' }}>
      <h2>5 · Patrón Factory — creación de usuarios por rol</h2>
      <p className="tenue" style={{ marginTop: 0 }}>
        <code>UsuarioFactory</code> es el <strong>único</strong> punto del sistema que construye
        usuarios, y por lo tanto el único donde se aplica el hash bcrypt. Es imposible, por
        construcción, crear un usuario con la contraseña en texto plano.
      </p>

      <div className="fila">
        <div className="campo">
          <label>Rol</label>
          <select value={rol} onChange={(e) => { setRol(e.target.value); setR(null); }}>
            <option value="ESTUDIANTE">Estudiante</option>
            <option value="DOCENTE">Docente</option>
            <option value="COORDINADOR">Coordinador</option>
          </select>
        </div>
        <div className="campo">
          <label>Datos</label>
          <select value={completo ? 'si' : 'no'} onChange={(e) => { setCompleto(e.target.value === 'si'); setR(null); }}>
            <option value="si">Completos</option>
            <option value="no">Omitir campos obligatorios del rol</option>
          </select>
        </div>
        <div className="campo" style={{ flex: 0, minWidth: 150, display: 'flex', alignItems: 'flex-end' }}>
          <button onClick={construir}>Invocar la fábrica</button>
        </div>
      </div>

      {r && (
        <>
          <div className={`aviso ${r.creado ? 'exito' : 'error'}`}>
            {r.creado
              ? 'La fábrica construyó el objeto y cifró la contraseña.'
              : <><strong>{r.error.codigo}:</strong> {r.error.mensaje}</>}
            <div style={{ fontSize: '.82rem', marginTop: '.4rem' }}>{r.nota}</div>
          </div>
          {r.objeto && (
            <pre style={{ background: '#f4f5f7', padding: '.8rem 1rem', borderRadius: 6,
                          fontSize: '.8rem', overflowX: 'auto', borderLeft: '3px solid var(--navy)' }}>
{JSON.stringify(r.objeto, null, 2)}
            </pre>
          )}
          <p className="tenue" style={{ marginBottom: 0, fontSize: '.82rem' }}>
            Campos obligatorios por rol — Estudiante: {r.camposPorRol.ESTUDIANTE.join(', ')} ·
            Docente: {r.camposPorRol.DOCENTE.join(', ')} ·
            Coordinador: {r.camposPorRol.COORDINADOR.join(', ')}
          </p>
        </>
      )}
    </div>
  );
}
