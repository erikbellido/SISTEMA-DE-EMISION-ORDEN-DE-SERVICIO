import { useEffect, useState } from 'react';
import {
  ClipboardList,
  Columns3,
  LayoutDashboard,
  LogOut,
  PackagePlus,
  PlusCircle,
  Settings2,
  Users,
} from 'lucide-react';
import { AuthProvider, useAuth } from './auth/AuthContext';
import { EMPRESA } from './config/empresa';
import { obtenerCatalogosRecepcion } from './services/api';
import { OrdenServicioForm } from './components/OrdenServicioForm';
import { ComprobanteOrdenPrint } from './components/ComprobanteOrdenPrint';
import { LoginPage } from './components/LoginPage';
import { OrdenesList } from './components/OrdenesList';
import { UsuariosAdmin } from './components/UsuariosAdmin';
import { CatalogosAdmin } from './components/CatalogosAdmin';
import { SeguimientoPage } from './components/SeguimientoPage';
import { InicioPanel } from './components/InicioPanel';
import { TableroOrdenes } from './components/TableroOrdenes';
import { ToastProvider } from './components/Toasts';
import { iniciales } from './lib/equipo';
import type { CatalogosRecepcion, OrdenServicioDto } from './types/ordenServicio';

type Vista = 'inicio' | 'emitir' | 'ordenes' | 'tablero' | 'usuarios' | 'catalogos';

/**
 * Ruta pública de seguimiento (QR): /seguimiento/OS-2026-00001?t=token.
 * No hay react-router instalado, así que se resuelve manualmente por ruta.
 */
function obtenerCodigoSeguimiento(): string | null {
  const coincidencia = window.location.pathname.match(/^\/seguimiento\/([^/]+)\/?$/i);
  return coincidencia ? decodeURIComponent(coincidencia[1]) : null;
}

export function App() {
  const codigoSeguimiento = obtenerCodigoSeguimiento();

  if (codigoSeguimiento) {
    return <SeguimientoPage codigo={codigoSeguimiento} />;
  }

  return (
    <AuthProvider>
      <ToastProvider>
        <AppShell />
      </ToastProvider>
    </AuthProvider>
  );
}

function AppShell() {
  const { sesion, esJefe, cerrarSesion } = useAuth();
  const [vista, setVista] = useState<Vista>('inicio');

  if (!sesion) {
    return <LoginPage />;
  }

  const vistaEfectiva: Vista =
    !esJefe && (vista === 'usuarios' || vista === 'catalogos') ? 'emitir' : vista;

  const items: Array<{ id: Vista; etiqueta: string; icono: typeof PlusCircle }> = [
    { id: 'inicio', etiqueta: 'Inicio', icono: LayoutDashboard },
    { id: 'emitir', etiqueta: 'Emitir orden', icono: PlusCircle },
    { id: 'ordenes', etiqueta: 'Órdenes', icono: ClipboardList },
    { id: 'tablero', etiqueta: 'Tablero', icono: Columns3 },
    ...(esJefe
      ? [
          { id: 'usuarios' as Vista, etiqueta: 'Usuarios', icono: Users },
          { id: 'catalogos' as Vista, etiqueta: 'Catálogos', icono: Settings2 },
        ]
      : []),
  ];

  return (
    <div className="min-h-screen">
      <header className="no-print relative overflow-hidden bg-gradient-to-r from-brand-950 via-brand-900 to-brand-800 text-white shadow-xl shadow-brand-950/20">
        <div className="pointer-events-none absolute -left-24 -top-32 h-72 w-72 rounded-full bg-brand-500/25 blur-3xl" />
        <div className="pointer-events-none absolute -right-10 top-4 h-64 w-64 rounded-full bg-sky-400/15 blur-3xl" />

        <div className="relative mx-auto max-w-7xl px-4">
          <div className="flex flex-wrap items-center justify-between gap-3 py-4">
            <div className="flex items-center gap-3">
              <img
                src="/logo-tecsin.jpg"
                alt="TECSIN"
                className="h-11 w-11 shrink-0 rounded-2xl bg-white object-cover shadow-lg shadow-brand-950/30 ring-1 ring-white/30"
              />
              <div>
                <h1 className="text-base font-bold leading-tight tracking-tight text-white">
                  {EMPRESA.nombre}
                </h1>
                <p className="text-xs text-brand-200/90">
                  Soporte Técnico — Órdenes de Servicio · {EMPRESA.direccion}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/10 text-xs font-bold text-white ring-1 ring-white/25">
                {iniciales(sesion.usuario.nombreCompleto)}
              </div>
              <div className="text-right">
                <p className="text-sm font-semibold text-white">{sesion.usuario.nombreCompleto}</p>
                <p className="text-xs text-brand-200/80">
                  @{sesion.usuario.nombreUsuario} ·{' '}
                  {sesion.usuario.rolCodigo === 'JEFE_SOPORTE' ? 'Jefe de Soporte' : 'Técnico'}
                </p>
              </div>
              <button
                type="button"
                onClick={cerrarSesion}
                title="Cerrar sesión"
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/5 px-3 py-2 text-sm font-medium text-brand-50 transition hover:border-white/30 hover:bg-white/15"
              >
                <LogOut className="h-4 w-4" />
                Salir
              </button>
            </div>
          </div>

          <nav className="no-print flex gap-1.5 overflow-x-auto pb-3">
            {items.map((item) => {
              const Icono = item.icono;
              const activa = vistaEfectiva === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setVista(item.id)}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-semibold transition ${
                    activa
                      ? 'bg-white text-brand-900 shadow-lg shadow-brand-950/30'
                      : 'text-brand-100/85 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Icono className="h-4 w-4" />
                  {item.etiqueta}
                </button>
              );
            })}
          </nav>
        </div>
        <div className="h-1 w-full bg-gradient-to-r from-accent-400/90 via-brand-400/70 to-transparent" />
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8">
        <div key={vistaEfectiva} className="animate-fade-up">
          {vistaEfectiva === 'inicio' && <InicioPanel onNavegar={(v) => setVista(v)} />}
          {vistaEfectiva === 'emitir' && <EmisionView />}
          {vistaEfectiva === 'ordenes' && <OrdenesList />}
          {vistaEfectiva === 'tablero' && <TableroOrdenes />}
          {vistaEfectiva === 'usuarios' && <UsuariosAdmin />}
          {vistaEfectiva === 'catalogos' && <CatalogosAdmin />}
        </div>
      </main>
    </div>
  );
}

function EmisionView() {
  const [catalogos, setCatalogos] = useState<CatalogosRecepcion | null>(null);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [ordenEmitida, setOrdenEmitida] = useState<OrdenServicioDto | null>(null);

  useEffect(() => {
    obtenerCatalogosRecepcion()
      .then(setCatalogos)
      .catch((err) =>
        setErrorCarga(
          err instanceof Error ? err.message : 'No se pudieron cargar los catálogos del taller.'
        )
      )
      .finally(() => setCargando(false));
  }, []);

  if (cargando) {
    return (
      <div className="card flex items-center justify-center gap-2 p-10 text-sm text-slate-500">
        <span className="h-2 w-2 animate-pulse rounded-full bg-brand-600" />
        Cargando catálogos del taller desde SQL Server...
      </div>
    );
  }

  if (errorCarga || !catalogos) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
        {errorCarga ?? 'No se pudieron cargar los catálogos.'}
      </div>
    );
  }

  if (ordenEmitida) {
    return (
      <ComprobanteOrdenPrint orden={ordenEmitida} onNuevaOrden={() => setOrdenEmitida(null)} />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <div className="icon-badge">
          <PackagePlus className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900">
            Recepción de equipo y emisión de orden
          </h2>
          <p className="text-sm text-slate-500">
            Registre al cliente, el equipo recibido y el presupuesto estimado del servicio.
          </p>
        </div>
      </div>
      <OrdenServicioForm catalogos={catalogos} onOrdenEmitida={(orden) => setOrdenEmitida(orden)} />
    </div>
  );
}

export default App;
