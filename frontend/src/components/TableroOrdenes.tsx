import { useEffect, useMemo, useState, type DragEvent } from 'react';
import {
  ArrowRightCircle,
  CalendarClock,
  Columns3,
  Eye,
  GripVertical,
  Loader2,
  RefreshCw,
  Search,
} from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import {
  BORDER_ESTADO,
  CHIP_PRIORIDAD,
  ESTADOS_ORDEN,
  ETIQUETAS_ESTADO,
  PESO_PRIORIDAD,
  PUNTO_ESTADO,
  SIGUIENTE_ESTADO,
  TRANSICIONES,
  type EstadoOrden,
} from '../lib/ordenEstados';
import {
  COLOR_EQUIPO,
  ICONO_EQUIPO,
  iniciales,
  nombreCorto,
  tipoEquipoDesdeDescripcion,
} from '../lib/equipo';
import { cambiarEstadoOrden, listarOrdenes, obtenerOrdenDetalle } from '../services/api';
import type { OrdenServicioDto, OrdenServicioResumen } from '../types/ordenServicio';
import { ComprobanteOrdenPrint } from './ComprobanteOrdenPrint';
import { MotivoAnulacionModal } from './MotivoAnulacionModal';
import { useToast } from './Toasts';

export function TableroOrdenes() {
  const { sesion, esJefe } = useAuth();
  const miUsuarioId = sesion?.usuario.usuarioId ?? 0;
  const { mostrarToast } = useToast();

  const [ordenes, setOrdenes] = useState<OrdenServicioResumen[]>([]);
  const [buscar, setBuscar] = useState('');
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refresco, setRefresco] = useState(0);
  const [actualizandoId, setActualizandoId] = useState<number | null>(null);
  const [arrastrando, setArrastrando] = useState<OrdenServicioResumen | null>(null);
  const [columnaSobre, setColumnaSobre] = useState<string | null>(null);
  const [detalle, setDetalle] = useState<OrdenServicioDto | null>(null);
  const [viendoId, setViendoId] = useState<number | null>(null);
  const [anulando, setAnulando] = useState<OrdenServicioResumen | null>(null);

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
          setError(err instanceof Error ? err.message : 'No se pudo cargar el tablero.');
        }
      })
      .finally(() => {
        if (!cancelado) setCargando(false);
      });
    return () => {
      cancelado = true;
    };
  }, [refresco]);

  const filtradas = useMemo(() => {
    const termino = buscar.trim().toLowerCase();
    if (!termino) return ordenes;
    return ordenes.filter(
      (o) =>
        o.codigoOrden.toLowerCase().includes(termino) ||
        o.clienteNombre.toLowerCase().includes(termino) ||
        o.clienteNumeroDocumento.includes(termino) ||
        o.equipoDescripcion.toLowerCase().includes(termino) ||
        o.tecnicoNombre.toLowerCase().includes(termino)
    );
  }, [ordenes, buscar]);

  const columnas = useMemo(
    () =>
      ESTADOS_ORDEN.map((estado) => ({
        estado,
        items: filtradas
          .filter((o) => o.estadoActual === estado)
          .sort((a, b) => {
            const peso = (PESO_PRIORIDAD[a.prioridad] ?? 9) - (PESO_PRIORIDAD[b.prioridad] ?? 9);
            if (peso !== 0) return peso;
            return new Date(a.fechaIngreso).getTime() - new Date(b.fechaIngreso).getTime();
          }),
      })),
    [filtradas]
  );

  function puedeMover(orden: OrdenServicioResumen): boolean {
    return (
      esJefe ||
      orden.usuarioAsignadoId === miUsuarioId ||
      orden.usuarioReceptorId === miUsuarioId
    );
  }

  async function moverOrden(orden: OrdenServicioResumen, destino: string) {
    if (destino === orden.estadoActual) return;

    if (!puedeMover(orden)) {
      mostrarToast(
        `Solo el técnico asignado o quien emitió ${orden.codigoOrden} puede cambiar su estado.`,
        'error'
      );
      return;
    }

    if (!(TRANSICIONES[orden.estadoActual] ?? []).includes(destino as EstadoOrden)) {
      mostrarToast(
        `No se puede pasar de "${ETIQUETAS_ESTADO[orden.estadoActual]}" a "${
          ETIQUETAS_ESTADO[destino] ?? destino
        }".`,
        'error'
      );
      return;
    }

    // El backend exige motivo para anular: abrir el modal primero.
    if (destino === 'ANULADO') {
      setAnulando(orden);
      return;
    }

    await ejecutarCambio(orden, destino);
  }

  async function ejecutarCambio(
    orden: OrdenServicioResumen,
    destino: string,
    comentario?: string
  ) {
    setActualizandoId(orden.ordenServicioId);
    try {
      const actualizada = await cambiarEstadoOrden(orden.ordenServicioId, destino, comentario);
      setOrdenes((prev) =>
        prev.map((o) =>
          o.ordenServicioId === orden.ordenServicioId
            ? { ...o, estadoActual: actualizada.estadoActual }
            : o
        )
      );
      mostrarToast(
        `${orden.codigoOrden} → "${ETIQUETAS_ESTADO[actualizada.estadoActual] ?? actualizada.estadoActual}".`,
        'success'
      );
    } catch (err) {
      mostrarToast(err instanceof Error ? err.message : 'No se pudo cambiar el estado.', 'error');
    } finally {
      setActualizandoId(null);
      setArrastrando(null);
    }
  }

  async function verDetalle(orden: OrdenServicioResumen) {
    setViendoId(orden.ordenServicioId);
    try {
      setDetalle(await obtenerOrdenDetalle(orden.codigoOrden));
    } catch (err) {
      mostrarToast(
        err instanceof Error ? err.message : 'No se pudo abrir el comprobante.',
        'error'
      );
    } finally {
      setViendoId(null);
    }
  }

  function alSoltar(evento: DragEvent<HTMLDivElement>, estado: string) {
    evento.preventDefault();
    setColumnaSobre(null);
    if (arrastrando) {
      void moverOrden(arrastrando, estado);
    }
    setArrastrando(null);
  }

  if (detalle) {
    return (
      <ComprobanteOrdenPrint
        orden={detalle}
        onNuevaOrden={() => setDetalle(null)}
        textoVolver="Volver al tablero"
      />
    );
  }

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="icon-badge">
            <Columns3 className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-xl font-bold tracking-tight text-slate-900">Tablero del taller</h2>
            <p className="text-sm text-slate-500">
              Arrastre una tarjeta entre columnas para actualizar el estado.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 ring-1 ring-slate-200">
            {filtradas.length} de {ordenes.length} órdenes
          </span>
          <button
            type="button"
            onClick={() => setRefresco((n) => n + 1)}
            className="btn-outline"
            title="Actualizar tablero"
          >
            <RefreshCw className={`h-4 w-4 ${cargando ? 'animate-spin' : ''}`} />
            Actualizar
          </button>
        </div>
      </header>

      <div className="card p-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={buscar}
            onChange={(e) => setBuscar(e.target.value)}
            placeholder="Filtrar por código, cliente, DNI/RUC, equipo o técnico..."
            className="field-input pl-10"
          />
        </div>
      </div>

      {error && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setRefresco((n) => n + 1)}
            className="font-semibold underline-offset-2 hover:underline"
          >
            Reintentar
          </button>
        </div>
      )}

      {cargando ? (
        <TableroSkeleton />
      ) : (
        <div className="flex gap-4 overflow-x-auto pb-2">
          {columnas.map((columna) => {
            const esDestino = columnaSobre === columna.estado;
            return (
              <div
                key={columna.estado}
                onDragOver={(e) => {
                  e.preventDefault();
                  setColumnaSobre(columna.estado);
                }}
                onDragLeave={(e) => {
                  if (e.currentTarget === e.target) setColumnaSobre(null);
                }}
                onDrop={(e) => alSoltar(e, columna.estado)}
                className={`w-72 shrink-0 rounded-2xl p-2.5 ring-1 transition ${
                  esDestino
                    ? 'bg-accent-50/70 ring-2 ring-accent-300'
                    : 'bg-slate-100/70 ring-slate-200/70'
                }`}
              >
                <div className="mb-2 flex items-center justify-between px-1">
                  <div className="flex items-center gap-2">
                    <span className={`h-2 w-2 rounded-full ${PUNTO_ESTADO[columna.estado]}`} />
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                      {ETIQUETAS_ESTADO[columna.estado]}
                    </h3>
                  </div>
                  <span className="num rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-500 ring-1 ring-slate-200">
                    {columna.items.length}
                  </span>
                </div>

                <div className="min-h-24 space-y-2.5">
                  {columna.items.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-300/80 px-3 py-6 text-center text-[11px] text-slate-400">
                      Sin órdenes
                    </div>
                  ) : (
                    columna.items.map((orden) => {
                      const tipo = tipoEquipoDesdeDescripcion(orden.equipoDescripcion);
                      const Icono = ICONO_EQUIPO[tipo] ?? ICONO_EQUIPO.Equipo;
                      const puede = puedeMover(orden);
                      const siguiente = SIGUIENTE_ESTADO[orden.estadoActual];
                      const enProceso = actualizandoId === orden.ordenServicioId;
                      const entregaVencida =
                        orden.fechaEstimadaEntrega !== null &&
                        !['ENTREGADO', 'ANULADO'].includes(orden.estadoActual) &&
                        new Date(orden.fechaEstimadaEntrega).getTime() < Date.now();

                      return (
                        <article
                          key={orden.ordenServicioId}
                          draggable={puede && !enProceso}
                          onDragStart={(e) => {
                            e.dataTransfer.effectAllowed = 'move';
                            e.dataTransfer.setData('text/plain', orden.codigoOrden);
                            setArrastrando(orden);
                          }}
                          onDragEnd={() => {
                            setArrastrando(null);
                            setColumnaSobre(null);
                          }}
                          className={`group relative rounded-xl border border-slate-200 border-l-4 bg-white p-3 shadow-sm transition hover:shadow-md ${
                            BORDER_ESTADO[orden.estadoActual] ?? 'border-l-slate-300'
                          } ${puede ? 'cursor-grab active:cursor-grabbing' : ''} ${
                            enProceso ? 'opacity-60' : ''
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex min-w-0 items-center gap-2">
                              <span
                                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                                  COLOR_EQUIPO[tipo] ?? COLOR_EQUIPO.Equipo
                                }`}
                              >
                                <Icono className="h-4 w-4" />
                              </span>
                              <div className="min-w-0">
                                <p className="truncate text-sm font-semibold text-slate-900">
                                  {orden.codigoOrden}
                                </p>
                                <span
                                  className={`inline-flex rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide ring-1 ${
                                    CHIP_PRIORIDAD[orden.prioridad] ?? CHIP_PRIORIDAD.NORMAL
                                  }`}
                                >
                                  {orden.prioridad}
                                </span>
                              </div>
                            </div>
                            {puede && (
                              <GripVertical className="h-4 w-4 shrink-0 text-slate-300 transition group-hover:text-slate-400" />
                            )}
                          </div>

                          <p className="mt-2 truncate text-sm font-medium text-slate-800">
                            {orden.clienteNombre}
                          </p>
                          <p className="truncate text-xs text-slate-500">{orden.equipoDescripcion}</p>
                          {orden.equiposCantidad > 1 && (
                            <span className="mt-1 inline-flex rounded-full bg-slate-100 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-slate-600 ring-1 ring-slate-200">
                              {orden.equiposCantidad} equipos
                            </span>
                          )}

                          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
                            <span
                              className={`flex items-center gap-1 ${
                                entregaVencida ? 'font-semibold text-red-600' : ''
                              }`}
                              title={
                                entregaVencida ? 'La entrega estimada ya venció' : 'Entrega estimada'
                              }
                            >
                              <CalendarClock className="h-3 w-3" />
                              {orden.fechaEstimadaEntrega
                                ? new Date(orden.fechaEstimadaEntrega).toLocaleDateString('es-PE', {
                                    day: '2-digit',
                                    month: 'short',
                                  })
                                : 'Sin fecha'}
                            </span>
                            <span className="num">S/ {orden.totalConIgv.toFixed(2)}</span>
                          </div>

                          <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-slate-100 pt-2">
                            <span className="flex min-w-0 items-center gap-1.5">
                              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[9px] font-bold text-slate-600">
                                {iniciales(orden.tecnicoNombre)}
                              </span>
                              <span className="truncate text-[11px] text-slate-500">
                                {nombreCorto(orden.tecnicoNombre)}
                              </span>
                            </span>

                            <span className="flex shrink-0 items-center gap-1 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
                              <button
                                type="button"
                                onClick={() => void verDetalle(orden)}
                                disabled={viendoId === orden.ordenServicioId}
                                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-brand-50 hover:text-brand-700"
                                title="Ver comprobante"
                              >
                                {viendoId === orden.ordenServicioId ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <Eye className="h-3.5 w-3.5" />
                                )}
                              </button>
                              {puede && siguiente && (
                                <button
                                  type="button"
                                  onClick={() => void moverOrden(orden, siguiente)}
                                  disabled={enProceso}
                                  className="inline-flex items-center gap-1 rounded-lg bg-accent-50 px-2 py-1 text-[11px] font-semibold text-accent-800 transition hover:bg-accent-100 disabled:opacity-60"
                                  title={`Mover a ${ETIQUETAS_ESTADO[siguiente]}`}
                                >
                                  {enProceso ? (
                                    <Loader2 className="h-3 w-3 animate-spin" />
                                  ) : (
                                    <ArrowRightCircle className="h-3 w-3" />
                                  )}
                                  {siguiente === 'ENTREGADO' ? 'Entregar' : 'Avanzar'}
                                </button>
                              )}
                            </span>
                          </div>
                        </article>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {anulando && (
        <MotivoAnulacionModal
          codigoOrden={anulando.codigoOrden}
          guardando={actualizandoId === anulando.ordenServicioId}
          onCancelar={() => setAnulando(null)}
          onConfirmar={(motivo) => {
            const orden = anulando;
            void ejecutarCambio(orden, 'ANULADO', motivo).then(() => setAnulando(null));
          }}
        />
      )}
    </div>
  );
}

function TableroSkeleton() {
  return (
    <div className="flex gap-4 overflow-hidden pb-2">
      {Array.from({ length: 6 }).map((_, indice) => (
        <div key={indice} className="w-72 shrink-0 rounded-2xl bg-slate-100/70 p-2.5">
          <div className="mb-2 flex items-center justify-between px-1">
            <div className="skeleton h-3 w-24" />
            <div className="skeleton h-4 w-6 rounded-full" />
          </div>
          <div className="space-y-2.5">
            <div className="skeleton h-32" />
            <div className="skeleton h-32" />
          </div>
        </div>
      ))}
    </div>
  );
}
