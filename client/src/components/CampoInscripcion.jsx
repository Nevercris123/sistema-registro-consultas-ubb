export function ErrorCampoInscripcion({ id, error }) {
  return error ? <small id={`error-${id}`} className="inscripciones-error-campo" role="alert">{error}</small> : null;
}

export default function CampoInscripcion({ id, label, nombre, valor, onChange, requerido = false, error, aviso, ...props }) {
  const idCampo = id ?? `ins-${nombre}`;
  const descripcion = [error && `error-${idCampo}`, aviso && `aviso-${idCampo}`].filter(Boolean).join(' ');
  return (
    <div className="campo">
      <label htmlFor={idCampo}>{label}{requerido && ' *'}</label>
      <input id={idCampo} name={nombre} value={valor} onChange={onChange} required={requerido}
        aria-invalid={error ? true : undefined} aria-describedby={descripcion || undefined} {...props} />
      <ErrorCampoInscripcion id={idCampo} error={error} />
      {aviso && <small id={`aviso-${idCampo}`} role="status">{aviso}</small>}
    </div>
  );
}
