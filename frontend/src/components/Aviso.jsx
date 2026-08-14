export default function Aviso({ tipo = 'error', children, alCerrar }) {
  if (!children) return null;
  return (
    <div className={`aviso ${tipo}`} role={tipo === 'error' ? 'alert' : 'status'}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem' }}>
        <span>{children}</span>
        {alCerrar && <button className="pequeno gris" onClick={alCerrar}>Cerrar</button>}
      </div>
    </div>
  );
}
