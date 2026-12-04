import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { CheckCircle2, Info, X, XCircle } from 'lucide-react';

export type ToastTipo = 'success' | 'error' | 'info';

interface ToastItem {
  id: number;
  tipo: ToastTipo;
  mensaje: string;
}

interface ToastContexto {
  mostrarToast: (mensaje: string, tipo?: ToastTipo) => void;
}

const ToastCtx = createContext<ToastContexto | null>(null);

const ESTILO_TOAST: Record<ToastTipo, { icono: typeof CheckCircle2; color: string; borde: string }> = {
  success: {
    icono: CheckCircle2,
    color: 'text-emerald-600',
    borde: 'border-emerald-200',
  },
  error: {
    icono: XCircle,
    color: 'text-red-600',
    borde: 'border-red-200',
  },
  info: {
    icono: Info,
    color: 'text-brand-600',
    borde: 'border-brand-200',
  },
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const idRef = useRef(0);

  const quitar = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const mostrarToast = useCallback(
    (mensaje: string, tipo: ToastTipo = 'success') => {
      const id = ++idRef.current;
      setToasts((prev) => [...prev, { id, tipo, mensaje }].slice(-4));
      window.setTimeout(() => quitar(id), 4500);
    },
    [quitar]
  );

  const valor = useMemo(() => ({ mostrarToast }), [mostrarToast]);

  return (
    <ToastCtx.Provider value={valor}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-4 z-[100] flex flex-col items-center gap-2 px-4 sm:inset-x-auto sm:right-6 sm:items-end"
      >
        {toasts.map((toast) => {
          const estilo = ESTILO_TOAST[toast.tipo];
          const Icono = estilo.icono;
          return (
            <div
              key={toast.id}
              role="status"
              className={`animate-toast-in pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-2xl border bg-white/95 p-3.5 shadow-2xl shadow-brand-950/20 backdrop-blur ${estilo.borde}`}
            >
              <Icono className={`mt-0.5 h-5 w-5 shrink-0 ${estilo.color}`} />
              <p className="flex-1 text-sm font-medium leading-snug text-slate-700">
                {toast.mensaje}
              </p>
              <button
                type="button"
                onClick={() => quitar(toast.id)}
                className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
                aria-label="Cerrar aviso"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastCtx.Provider>
  );
}

export function useToast(): ToastContexto {
  const contexto = useContext(ToastCtx);
  if (!contexto) {
    throw new Error('useToast debe usarse dentro de <ToastProvider>.');
  }
  return contexto;
}
