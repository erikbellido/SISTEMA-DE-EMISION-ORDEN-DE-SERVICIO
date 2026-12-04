import { useCallback, useEffect, useState } from 'react';
import {
  CalendarClock,
  CircleAlert,
  Loader2,
  PackageSearch,
  RefreshCw,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import { EMPRESA } from '../config/empresa';
import { CLASES_ESTADO, ETIQUETAS_ESTADO } from '../lib/ordenEstados';
import { obtenerSeguimientoPublico } from '../services/api';
import type { SeguimientoOrden } from '../types/ordenServicio';

interface Props {
  codigo: string;
}

const ETIQUETAS_INTERVENCION: Record<string, string> = {
  DIAGNOSTICO: 'Diagnóstico',
  MANTENIMIENTO: 'Mantenimiento',
  REPARACION: 'Reparación',
  REPOTENCIACION: 'Repotenciación',
};

function formatearFecha(valor: string | null): string | null {
  if (!valor) return null;
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return null;
  return fecha.toLocaleString('es-PE', { dateStyle: 'medium', timeStyle: 'short' });
}

export function SeguimientoPage({ codigo }: Props) {
  const [token] = useState(() => new URLSearchParams(window.location.search).get('t')?.trim() ?? '');
  const [orden, setOrden] = useState<SeguimientoOrden | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    if (!token) {
      setCargando(false);
      return;
    }
    setCargando(true);
    setError(null);
    try {
      setOrden(await obtenerSeguimientoPublico(codigo, token));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo consultar el estado de la orden.'
      );
    } finally {
      setCargando(false);
    }
  }, [codigo, token]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  useEffect(() => {
    const tituloAnterior = document.title;
    document.title = `Seguimiento ${codigo} — TECSIN`;
    return () => {
      document.title = tituloAnterior;
    };
  }, [codigo]);

  const ultimaActualizacion = orden?.historial.at(-1)?.fecha
    ? formatearFecha(orden.historial.at(-1)!.fecha)
    : null;

  return (
    <div className="relative min-h-screen overflow-hidden bg-gradient-to-br from-brand-950 via-brand-900 to-brand-800 px-4 py-10 text-slate-900">
      <div className="pointer-events-none absolute -left-32 -top-40 h-96 w-96 rounded-full bg-brand-500/25 blur-3xl" />
      <div className="pointer-events-none absolute -right-24 bottom-0 h-80 w-80 rounded-full bg-sky-400/20 blur-3xl" />

      <div className="relative mx-auto w-full max-w-xl">
        <header className="mb-6 flex items-center gap-3 text-white">
          <img
            src="/logo-tecsin.jpg"
            alt="TECSIN"
            className="h-12 w-12 shrink-0 rounded-2xl bg-white object-cover shadow-lg shadow-brand-950/40 ring-1 ring-white/30"
          />
          <div>
            <p className="text-base font-bold leading-tight">{EMPRESA.nombre}</p>
            <p className="text-xs text-brand-200/90">Soporte Técnico — Seguimiento de orden</p>
          </div>
        </header>

        <main className="rounded-3xl bg-white p-6 shadow-2xl shadow-brand-950/40 sm:p-8">
          {!token ? (
            <EstadoMensaje
              tipo="error"
              titulo="Enlace incompleto"
              mensaje="Este enlace no incluye el código de seguimiento. Escanee nuevamente el QR impreso en su comprobante."
            />
          ) : cargando ? (
            <div className="flex flex-col items-center gap-3 py-14 text-slate-500">
              <Loader2 className="h-8 w-8 animate-spin text-brand-600" />
              <p className="text-sm">Consultando el estado de su orden...</p>
            </div>
          ) : error || !orden ? (
            <EstadoMensaje
              tipo="error"
              titulo="No pudimos mostrar la orden"
              mensaje={error ?? 'No se encontró la información de esta orden.'}
              onReintentar={cargar}
            />
          ) : (
            <div className="space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Orden de Servicio
                  </p>
                  <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                    {orden.codigoOrden}
                  </h1>
                  <p className="mt-1 text-sm text-slate-500">
                    Cliente: <span className="font-medium text-slate-700">{orden.clienteNombre}</span>
                  </p>
                </div>
                <span
                  className={`inline-flex items-center rounded-full px-3 py-1 text-sm font-semibold ring-1 ring-inset ${
                    CLASES_ESTADO[orden.estadoActual] ?? 'bg-slate-100 text-slate-700 ring-slate-200'
                  }`}
                >
                  {ETIQUETAS_ESTADO[orden.estadoActual] ?? orden.estadoActual}
                </span>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
                    <Wrench className="h-3.5 w-3.5" />
                    {orden.equipos.length > 1 ? `Equipos (${orden.equipos.length})` : 'Equipo'}
                  </div>
                  <ul className="mt-1 space-y-0.5">
                    {orden.equipos.map((equipo, indice) => (
                      <li key={`${equipo}-${indice}`} className="text-sm font-medium text-slate-800">
                        {orden.equipos.length > 1 ? `${indice + 1}. ` : ''}
                        {equipo}
                      </li>
                    ))}
                  </ul>
                  <p className="mt-1 text-xs text-slate-500">
                    {ETIQUETAS_INTERVENCION[orden.tipoIntervencion] ?? orden.tipoIntervencion}
                    {orden.esGarantiaTienda ? ' · Garantía de tienda' : ''}
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
                    <CalendarClock className="h-3.5 w-3.5" />
                    Fechas
                  </div>
                  <p className="mt-1 text-sm text-slate-700">
                    Ingreso: <span className="font-medium">{formatearFecha(orden.fechaIngreso) ?? '—'}</span>
                  </p>
                  <p className="text-sm text-slate-700">
                    Entrega estimada:{' '}
                    <span className="font-medium">
                      {formatearFecha(orden.fechaEstimadaEntrega) ?? 'Por confirmar'}
                    </span>
                  </p>
                  {orden.fechaEntregaReal && (
                    <p className="text-sm text-emerald-700">
                      Entregado el{' '}
                      <span className="font-semibold">{formatearFecha(orden.fechaEntregaReal)}</span>
                    </p>
                  )}
                </div>
              </div>

              <section>
                <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-slate-500">
                  Avance del servicio
                </h2>
                <ol className="relative space-y-4 border-l-2 border-slate-200 pl-5">
                  {orden.historial.map((paso, indice) => {
                    const esUltimo = indice === orden.historial.length - 1;
                    return (
                      <li key={`${paso.estado}-${paso.fecha}-${indice}`} className="relative">
                        <span
                          className={`absolute -left-[27px] top-0.5 flex h-4 w-4 items-center justify-center rounded-full ring-4 ring-white ${
                            esUltimo ? 'bg-brand-600' : 'bg-slate-300'
                          }`}
                        />
                        <p
                          className={`text-sm font-semibold ${
                            esUltimo ? 'text-brand-800' : 'text-slate-700'
                          }`}
                        >
                          {ETIQUETAS_ESTADO[paso.estado] ?? paso.estado}
                        </p>
                        <p className="text-xs text-slate-500">{formatearFecha(paso.fecha) ?? '—'}</p>
                      </li>
                    );
                  })}
                </ol>
                {ultimaActualizacion && (
                  <p className="mt-3 text-xs text-slate-400">
                    Última actualización: {ultimaActualizacion}
                  </p>
                )}
              </section>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
                <p className="flex items-center gap-1.5 text-xs text-slate-500">
                  <ShieldCheck className="h-4 w-4 text-emerald-600" />
                  Enlace privado de solo lectura.
                </p>
                <button
                  type="button"
                  onClick={() => void cargar()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:border-brand-400 hover:text-brand-800"
                >
                  <RefreshCw className="h-4 w-4" />
                  Actualizar
                </button>
              </div>
            </div>
          )}
        </main>

        <footer className="mt-6 text-center text-xs text-brand-200/80">
          <p>
            ¿Consultas sobre su equipo? {EMPRESA.telefono} · {EMPRESA.direccion}
          </p>
          <p className="mt-1">Este enlace se genera automáticamente al emitir la orden.</p>
        </footer>
      </div>
    </div>
  );
}

function EstadoMensaje({
  tipo,
  titulo,
  mensaje,
  onReintentar,
}: {
  tipo: 'error' | 'info';
  titulo: string;
  mensaje: string;
  onReintentar?: () => void;
}) {
  const Icono = tipo === 'error' ? CircleAlert : PackageSearch;
  return (
    <div className="flex flex-col items-center gap-3 py-12 text-center">
      <span
        className={`flex h-12 w-12 items-center justify-center rounded-2xl ${
          tipo === 'error' ? 'bg-red-50 text-red-600' : 'bg-brand-50 text-brand-700'
        }`}
      >
        <Icono className="h-6 w-6" />
      </span>
      <h2 className="text-lg font-bold text-slate-900">{titulo}</h2>
      <p className="max-w-sm text-sm text-slate-500">{mensaje}</p>
      {onReintentar && (
        <button
          type="button"
          onClick={onReintentar}
          className="mt-1 inline-flex items-center gap-1.5 rounded-xl bg-brand-800 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-900"
        >
          <RefreshCw className="h-4 w-4" />
          Reintentar
        </button>
      )}
    </div>
  );
}
