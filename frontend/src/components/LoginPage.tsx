import { useState, type FormEvent } from 'react';
import { Loader2, LockKeyhole, UserRound } from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import { EMPRESA } from '../config/empresa';

export function LoginPage() {
  const { iniciarSesion } = useAuth();
  const [nombreUsuario, setNombreUsuario] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setEnviando(true);
    try {
      await iniciarSesion(nombreUsuario, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo iniciar sesión.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-brand-950 px-4 py-10">
      <div className="pointer-events-none absolute -left-32 -top-40 h-96 w-96 rounded-full bg-brand-600/30 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-40 -right-24 h-96 w-96 rounded-full bg-sky-500/20 blur-3xl" />
      <div className="pointer-events-none absolute left-1/2 top-0 h-72 w-72 -translate-x-1/2 rounded-full bg-brand-400/10 blur-3xl" />

      <div className="relative grid w-full max-w-4xl overflow-hidden rounded-3xl bg-white shadow-[0_40px_90px_-30px_rgba(3,10,30,0.85)] ring-1 ring-white/10 md:grid-cols-2">
        {/* Panel de marca */}
        <div className="relative flex flex-col justify-center overflow-hidden bg-gradient-to-br from-brand-950 via-brand-900 to-brand-700 p-10 text-white">
          <div
            className="pointer-events-none absolute inset-0 opacity-70"
            style={{
              backgroundImage:
                'linear-gradient(rgba(255,255,255,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.06) 1px, transparent 1px)',
              backgroundSize: '36px 36px',
            }}
          />
          <div className="pointer-events-none absolute -bottom-24 -right-16 h-64 w-64 rounded-full bg-brand-500/30 blur-2xl" />

          <div className="relative">
            <div className="inline-flex h-20 w-20 items-center justify-center overflow-hidden rounded-2xl bg-white p-1 shadow-xl shadow-brand-950/50 ring-1 ring-white/40">
              <img src="/logo-tecsin.jpg" alt="TECSIN" className="h-full w-full object-contain" />
            </div>
            <h1 className="mt-7 text-2xl font-bold leading-tight tracking-tight">
              {EMPRESA.nombre}
            </h1>
            <div className="mt-7 h-1 w-14 rounded-full bg-gradient-to-r from-accent-400 to-brand-400" />
          </div>
        </div>

        {/* Formulario */}
        <div className="p-8 sm:p-10">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-brand-700">
            Acceso al sistema
          </p>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">Iniciar sesión</h2>
          <p className="mt-1.5 text-sm text-slate-500">
            Acceda con su usuario de técnico o jefe de soporte.
          </p>

          <form onSubmit={onSubmit} className="mt-7 space-y-4">
            <div>
              <label htmlFor="usuario" className="field-label">
                Usuario
              </label>
              <div className="relative">
                <UserRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="usuario"
                  value={nombreUsuario}
                  onChange={(e) => setNombreUsuario(e.target.value)}
                  autoComplete="username"
                  autoFocus
                  required
                  className="field-input pl-10"
                  placeholder="Ej. eparco"
                />
              </div>
            </div>

            <div>
              <label htmlFor="password" className="field-label">
                Contraseña
              </label>
              <div className="relative">
                <LockKeyhole className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  required
                  className="field-input pl-10"
                  placeholder="••••••••"
                />
              </div>
            </div>

            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                {error}
              </div>
            )}

            <button type="submit" disabled={enviando} className="btn-primary w-full py-3">
              {enviando && <Loader2 className="h-4 w-4 animate-spin" />}
              Ingresar
            </button>
          </form>

          <p className="mt-6 text-center text-xs text-slate-400">
            ¿Olvidó su contraseña? Solicite al jefe de soporte que la restablezca.
          </p>
        </div>
      </div>
    </div>
  );
}
