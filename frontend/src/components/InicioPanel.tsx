import { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  CalendarClock,
  Columns3,
  Inbox,
  PackageCheck,
  PlusCircle,
  RefreshCw,
  TrendingUp,
  Wallet,
  Wrench,
} from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import {
  BORDER_ESTADO,
  CLASES_ESTADO,
  CHIP_PRIORIDAD,
  ESTADOS_ORDEN,
  ETIQUETAS_ESTADO,
  PUNTO_ESTADO,
} from '../lib/ordenEstados';
import {
  COLOR_EQUIPO,
  ICONO_EQUIPO,
  iniciales,
  nombreCorto,
  tipoEquipoDesdeDescripcion,
} from '../lib/equipo';
import { listarOrdenes } from '../services/api';
import type { OrdenServicioResumen } from '../types/ordenServicio';
import { ContadorAnimado } from './ContadorAnimado';

type VistaDestino = 'emitir' | 'ordenes' | 'tablero';

interface Props {
  onNavegar: (vista: VistaDestino) => void;
}

function esMismoDia(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function saludo(): string {
  const hora = new Date().getHours();
  if (hora < 12) return 'Buenos días';
  if (hora < 19) return 'Buenas tardes';
  return 'Buenas noches';
}

export function InicioPanel({ onNavegar }: Props) {
  const { sesion } = useAuth();
  const [ordenes, setOrdenes] = useState<OrdenServicioResumen[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refresco, setRefresco] = useState(0);

  useEffect(() => {
    let cancelado = false;
    setCargando(true);
    listarOrdenes({})
      .then((data) => {
        if (!cancelado) {
          setOrdenes(data);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelado) {
          setError(err instanceof Error ? err.message : 'No se pudo cargar el panel.');
        }
      })
      .finally(() => {
        if (!cancelado) setCargando(false);
      });
    return () => {
      cancelado = true;
    };
  }, [refresco]);

  const metricas = useMemo(() => {
    const ahora = new Date();
    const inicioMes = new Date(ahora.getFullYear(), ahora.getMonth(), 1);

    const ingresosHoy = ordenes.filter((o) => esMismoDia(new Date(o.fechaIngreso), ahora)).length;
    const enTaller = ordenes.filter(
      (o) => !['ENTREGADO', 'ANULADO'].includes(o.estadoActual)
    ).length;
    const listas = ordenes.filter((o) => o.estadoActual === 'LISTO_PARA_ENTREGA').length;
    const entregadas = ordenes.filter((o) => o.estadoActual === 'ENTREGADO').length;
    const totalMes = ordenes
      .filter((o) => new Date(o.fechaIngreso) >= inicioMes)
      .reduce((acc, o) => acc + o.totalConIgv, 0);

    const dias = Array.from({ length: 7 }, (_, i) => {
      const dia = new Date();
      dia.setHours(0, 0, 0, 0);
      dia.setDate(dia.getDate() - (6 - i));
      return {
        fecha: dia,
        cantidad: ordenes.filter((o) => esMismoDia(new Date(o.fechaIngreso), dia)).length,
      };
    });

    const porEstado = ESTADOS_ORDEN.map((estado) => ({
      estado,
      cantidad: ordenes.filter((o) => o.estadoActual === estado).length,
    }));

    return { ingresosHoy, enTaller, listas, entregadas, totalMes, dias, porEstado };
  }, [ordenes]);

  const maxDia = Math.max(1, ...metricas.dias.map((d) => d.cantidad));
  const maxEstado = Math.max(1, ...metricas.porEstado.map((e) => e.cantidad));
  const recientes = ordenes.slice(0, 5);
  const nombre = sesion?.usuario.nombreCompleto.split(/\s+/)[0] ?? '';

  const fechaLargaCruda = new Date().toLocaleDateString('es-PE', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  const fechaLarga = fechaLargaCruda.charAt(0).toUpperCase() + fechaLargaCruda.slice(1);

  if (cargando) {
    return <PanelSkeleton />;
  }

  if (error) {
    return (
      <div className="card flex flex-col items-center gap-3 p-10 text-center">
        <p className="text-sm text-red-700">{error}</p>
        <button type="button" onClick={() => setRefresco((n) => n + 1)} className="btn-outline">
          <RefreshCw className="h-4 w-4" /> Reintentar
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Encabezado */}
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-700">
            Panel de control
          </p>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            {saludo()}, {nombre}
          </h2>
          <p className="text-sm text-slate-500">{fechaLarga}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setRefresco((n) => n + 1)}
            className="btn-outline px-3"
            title="Actualizar datos"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
          <button type="button" onClick={() => onNavegar('tablero')} className="btn-outline">
            <Columns3 className="h-4 w-4" />
            Ver tablero
          </button>
          <button type="button" onClick={() => onNavegar('emitir')} className="btn-primary">
            <PlusCircle className="h-4 w-4" />
            Nueva orden
          </button>
        </div>
      </header>

      {/* Indicadores */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <TarjetaIndicador
          titulo="Equipos en taller"
          valor={metricas.enTaller}
          icono={Wrench}
          tono="text-brand-700 bg-brand-50"
          detalle={`${metricas.entregadas} entregadas en total`}
          demora={0}
        />
        <TarjetaIndicador
          titulo="Listas para entrega"
          valor={metricas.listas}
          icono={PackageCheck}
          tono="text-emerald-700 bg-emerald-50"
          detalle={metricas.listas > 0 ? 'Requieren aviso al cliente' : 'Sin pendientes'}
          demora={60}
          destacado={metricas.listas > 0}
        />
        <TarjetaIndicador
          titulo="Órdenes de hoy"
          valor={metricas.ingresosHoy}
          icono={CalendarClock}
          tono="text-sky-700 bg-sky-50"
          detalle="Equipos recepcionados hoy"
          demora={120}
        />
        <TarjetaIndicador
          titulo="Total estimado del mes"
          valor={metricas.totalMes}
          prefijo="S/ "
          decimales
          icono={Wallet}
          tono="text-accent-700 bg-accent-50"
          detalle="Suma de órdenes del mes"
          demora={180}
        />
      </div>

      {/* Gráfico + distribución */}
      <div className="grid gap-4 lg:grid-cols-5">
        <section className="card animate-fade-up p-5 lg:col-span-3">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="flex items-center gap-2 text-base font-bold text-slate-900">
                <TrendingUp className="h-4 w-4 text-brand-600" />
                Órdenes de los últimos 7 días
              </h3>
              <p className="text-xs text-slate-500">Órdenes recepcionadas por día.</p>
            </div>
            <span className="rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700 ring-1 ring-brand-100">
              {metricas.dias.reduce((acc, d) => acc + d.cantidad, 0)} en total
            </span>
          </div>

          <div className="flex h-40 items-end gap-2 sm:gap-3">
            {metricas.dias.map((dia, indice) => {
              const esHoy = indice === metricas.dias.length - 1;
              const alto = Math.max(6, Math.round((dia.cantidad / maxDia) * 100));
              return (
                <div key={indice} className="flex flex-1 flex-col items-center gap-1.5">
                  <span className="num text-xs font-semibold text-slate-500">{dia.cantidad}</span>
                  <div className="flex h-28 w-full items-end justify-center rounded-lg bg-slate-50">
                    <div
                      className={`chart-bar w-full max-w-10 rounded-t-lg ${
                        esHoy
                          ? 'bg-gradient-to-t from-accent-600 to-accent-400'
                          : 'bg-gradient-to-t from-brand-700 to-brand-400'
                      }`}
                      style={{ height: `${alto}%`, animationDelay: `${indice * 40}ms` }}
                      title={`${dia.cantidad} orden(es)`}
                    />
                  </div>
                  <span
                    className={`text-[11px] capitalize ${
                      esHoy ? 'font-bold text-accent-700' : 'text-slate-400'
                    }`}
                  >
                    {dia.fecha.toLocaleDateString('es-PE', { weekday: 'short' })}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        <section className="card animate-fade-up p-5 lg:col-span-2">
          <h3 className="text-base font-bold text-slate-900">Estado del taller</h3>
          <p className="mb-4 text-xs text-slate-500">Distribución actual de las órdenes.</p>
          <div className="space-y-3">
            {metricas.porEstado.map((fila) => (
              <div key={fila.estado}>
                <div className="mb-1 flex items-center justify-between gap-2 text-sm">
                  <span className="flex items-center gap-2 text-slate-600">
                    <span className={`h-2 w-2 rounded-full ${PUNTO_ESTADO[fila.estado]}`} />
                    {ETIQUETAS_ESTADO[fila.estado]}
                  </span>
                  <span className="num font-semibold text-slate-800">{fila.cantidad}</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full ${PUNTO_ESTADO[fila.estado]} transition-all duration-500`}
                    style={{ width: `${Math.round((fila.cantidad / maxEstado) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Actividad reciente */}
      <section className="card animate-fade-up overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4">
          <div>
            <h3 className="text-base font-bold text-slate-900">Últimas órdenes</h3>
            <p className="text-xs text-slate-500">Los ingresos más recientes del taller.</p>
          </div>
          <button
            type="button"
            onClick={() => onNavegar('ordenes')}
            className="btn-outline text-xs"
          >
            Ver todas
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {recientes.length === 0 ? (
          <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
              <Inbox className="h-6 w-6" />
            </span>
            <div>
              <p className="text-sm font-semibold text-slate-800">Aún no hay órdenes registradas</p>
              <p className="text-xs text-slate-500">
                Emita la primera orden de servicio para verla aquí.
              </p>
            </div>
            <button type="button" onClick={() => onNavegar('emitir')} className="btn-primary text-xs">
              <PlusCircle className="h-4 w-4" /> Emitir la primera orden
            </button>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {recientes.map((orden) => {
              const tipo = tipoEquipoDesdeDescripcion(orden.equipoDescripcion);
              const Icono = ICONO_EQUIPO[tipo] ?? ICONO_EQUIPO.Equipo;
              return (
                <li key={orden.ordenServicioId}>
                  <button
                    type="button"
                    onClick={() => onNavegar('ordenes')}
                    className={`flex w-full items-center gap-3 border-l-4 px-5 py-3 text-left transition hover:bg-slate-50 ${
                      BORDER_ESTADO[orden.estadoActual] ?? 'border-l-slate-200'
                    }`}
                  >
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                        COLOR_EQUIPO[tipo] ?? COLOR_EQUIPO.Equipo
                      }`}
                    >
                      <Icono className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-slate-900">{orden.codigoOrden}</span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ring-1 ${
                            CHIP_PRIORIDAD[orden.prioridad] ?? CHIP_PRIORIDAD.NORMAL
                          }`}
                        >
                          {orden.prioridad}
                        </span>
                        {orden.equiposCantidad > 1 && (
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600 ring-1 ring-slate-200">
                            {orden.equiposCantidad} equipos
                          </span>
                        )}
                      </span>
                      <span className="mt-0.5 block truncate text-xs text-slate-500">
                        {orden.clienteNombre} · {orden.equipoDescripcion}
                      </span>
                    </span>
                    <span className="hidden items-center gap-2 sm:flex">
                      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-100 text-[10px] font-bold text-slate-600">
                        {iniciales(orden.tecnicoNombre)}
                      </span>
                      <span className="max-w-32 truncate text-xs text-slate-500">
                        {nombreCorto(orden.tecnicoNombre)}
                      </span>
                    </span>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ${
                        CLASES_ESTADO[orden.estadoActual] ??
                        'bg-slate-100 text-slate-700 ring-slate-200'
                      }`}
                    >
                      {ETIQUETAS_ESTADO[orden.estadoActual] ?? orden.estadoActual}
                    </span>
                    <span className="num hidden w-24 shrink-0 text-right text-sm font-semibold text-slate-700 md:block">
                      S/ {orden.totalConIgv.toFixed(2)}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

function TarjetaIndicador({
  titulo,
  valor,
  prefijo,
  decimales,
  icono: Icono,
  tono,
  detalle,
  demora,
  destacado,
}: {
  titulo: string;
  valor: number;
  prefijo?: string;
  decimales?: boolean;
  icono: typeof Wrench;
  tono: string;
  detalle: string;
  demora: number;
  destacado?: boolean;
}) {
  return (
    <div
      className={`card card-hover animate-fade-up p-4 ${
        destacado ? 'ring-1 ring-emerald-200' : ''
      }`}
      style={{ animationDelay: `${demora}ms` }}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">{titulo}</p>
        <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${tono}`}>
          <Icono className="h-4 w-4" />
        </span>
      </div>
      <p className="mt-2 text-2xl font-bold text-slate-900">
        <ContadorAnimado valor={valor} prefijo={prefijo} decimales={decimales} />
      </p>
      <p className="mt-0.5 text-xs text-slate-400">{detalle}</p>
    </div>
  );
}

function PanelSkeleton() {
  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <div className="skeleton h-3 w-28" />
        <div className="skeleton h-7 w-64" />
        <div className="skeleton h-3 w-40" />
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="card p-4">
            <div className="flex items-start justify-between">
              <div className="skeleton h-3 w-24" />
              <div className="skeleton h-9 w-9 rounded-xl" />
            </div>
            <div className="skeleton mt-3 h-7 w-16" />
            <div className="skeleton mt-2 h-3 w-28" />
          </div>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-5">
        <div className="skeleton h-64 lg:col-span-3" />
        <div className="skeleton h-64 lg:col-span-2" />
      </div>
      <div className="skeleton h-72" />
    </div>
  );
}
