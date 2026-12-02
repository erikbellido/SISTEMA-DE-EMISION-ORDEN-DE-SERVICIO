import { useEffect, useState } from 'react';
import { MonitorCog } from 'lucide-react';
import { obtenerCatalogosRecepcion } from './services/api';
import { OrdenServicioForm } from './components/OrdenServicioForm';
import { ComprobanteOrdenPrint } from './components/ComprobanteOrdenPrint';
import type { CatalogosRecepcion, OrdenServicioDto } from './types/ordenServicio';

export function App() {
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

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="no-print border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white">
              <MonitorCog className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900">
                Módulo de Soporte Técnico — Órdenes de Servicio
              </h1>
              <p className="text-xs text-slate-500">
                Recepción digital, caché RENIEC/SUNAT, trazabilidad técnica e impresión A5 / 80mm
              </p>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6">
        {cargando && (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            Cargando catálogos del taller desde SQL Server...
          </div>
        )}

        {errorCarga && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {errorCarga}
          </div>
        )}

        {!cargando && !errorCarga && catalogos && (
          <>
            {ordenEmitida ? (
              <ComprobanteOrdenPrint
                orden={ordenEmitida}
                onNuevaOrden={() => setOrdenEmitida(null)}
              />
            ) : (
              <OrdenServicioForm
                catalogos={catalogos}
                onOrdenEmitida={(orden) => setOrdenEmitida(orden)}
              />
            )}
          </>
        )}
      </main>
    </div>
  );
}

export default App;
