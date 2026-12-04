import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Loader2, X } from 'lucide-react';

interface MotivoAnulacionModalProps {
  codigoOrden: string;
  guardando: boolean;
  onConfirmar: (motivo: string) => void;
  onCancelar: () => void;
}

/**
 * Modal obligatorio para anular una orden: el backend exige un motivo
 * (comentario) y window.prompt no está disponible en todos los entornos.
 */
export function MotivoAnulacionModal({
  codigoOrden,
  guardando,
  onConfirmar,
  onCancelar,
}: MotivoAnulacionModalProps) {
  const [motivo, setMotivo] = useState('');
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  function confirmar() {
    const texto = motivo.trim();
    if (texto.length < 5) {
      setError('Describa el motivo de la anulación (mínimo 5 caracteres).');
      return;
    }
    setError(null);
    onConfirmar(texto);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget && !guardando) onCancelar();
      }}
    >
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-50 text-red-600">
              <AlertTriangle className="h-5 w-5" />
            </span>
            <div>
              <h3 className="text-base font-bold text-slate-900">Anular orden {codigoOrden}</h3>
              <p className="text-xs text-slate-500">
                Indique el motivo. Quedará registrado en el historial.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancelar}
            disabled={guardando}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
            aria-label="Cerrar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <textarea
          ref={inputRef}
          value={motivo}
          onChange={(e) => setMotivo(e.target.value)}
          rows={3}
          disabled={guardando}
          placeholder="Ej.: Cliente retiró el equipo sin autorizar el servicio."
          className="field-input resize-none"
        />

        {error && <p className="mt-2 text-xs font-medium text-red-600">{error}</p>}

        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onCancelar} disabled={guardando} className="btn-outline">
            Cancelar
          </button>
          <button
            type="button"
            onClick={confirmar}
            disabled={guardando}
            className="btn-primary bg-red-600 hover:bg-red-700"
          >
            {guardando && <Loader2 className="h-4 w-4 animate-spin" />}
            Confirmar anulación
          </button>
        </div>
      </div>
    </div>
  );
}
