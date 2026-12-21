import { useEffect } from "react";

export default function Modal({
  abierto,
  onCerrar,
  titulo,
  cerrarAlHacerClickAfuera = true,
  children,
}) {
  useEffect(() => {
    if (!abierto) return;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e) => {
      if (e.key === "Escape") onCerrar();
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [abierto, onCerrar]);

  if (!abierto) return null;

  return (
    <div
      className="modal-overlay"
      onClick={cerrarAlHacerClickAfuera ? onCerrar : undefined}
    >
      <div className="modal-caja" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>{titulo}</h3>
          <button type="button" className="btn-cerrar-modal" onClick={onCerrar}>
            ✕
          </button>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}