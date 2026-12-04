import { useEffect, useMemo, useState } from 'react';
import { ClipboardList, Eye, Loader2, PackageCheck, RefreshCw, Search, Wrench } from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import { cambiarEstadoOrden, listarOrdenes, obtenerOrdenDetalle } from '../services/api';
import type { OrdenServicioDto, OrdenServicioResumen } from '../types/ordenServicio';
import {
  BORDER_ESTADO,
  CHIP_PRIORIDAD,
  CLASES_ESTADO,
  ESTADOS_ORDEN,
  ETIQUETAS_ESTADO,
  TRANSICIONES,
} from '../lib/ordenEstados';
import {
  COLOR_EQUIPO,
  ICONO_EQUIPO,
  iniciales,
  nombreCorto,
  tipoEquipoDesdeDescripcion,
} from '../lib/equipo';
import { ComprobanteOrdenPrint } from './ComprobanteOrdenPrint';
import { ContadorAnimado } from './ContadorAnimado';
import { AjustesOrdenModal } from './AjustesOrdenModal';
import { MotivoAnulacionModal } from './MotivoAnulacionModal';
import { useToast } from './Toasts';

export function OrdenesList() {
  const { sesion, esJefe } = useAuth();
  const miUsuarioId = sesion?.usuario.usuarioId ?? 0;
  const { mostrarToast } = useToast();
  const [ordenes, setOrdenes] = useState<OrdenServicioResumen[]>([]);
  const [estado, setEstado] = useState('');
  const [buscar, setBuscar] = useState('');
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [detalle, setDetalle] = useState<OrdenServicioDto | null>(null);
  const [viendoId, setViendoId] = useState<number | null>(null);
  const [actualizandoId, setActualizandoId] = useState<number | null>(null);
  const [anulando, setAnulando] = useState<OrdenServicioResumen | null>(null);
  const [ajustes, setAjustes] = useState<OrdenServicioDto | null>(null);
  const [refresco, setRefresco] = useState(0);

  useEffect(() => {
    let cancelado = false;
    const timer = setTimeout(async () => {
      setCargando(true);
      try {
        const data = await listarOrdenes({ estado, buscar });
        if (!cancelado) {
          setOrdenes(data);
          setError(null);
        }
      } catch (err) {
        if (!cancelado) {
          setError(err instanceof Error ? err.message : 'No se pudieron cargar las órdenes.');
        }
      } finally {
        if (!cancelado) {
          setCargando(false);
        }
      }
    }, 300);

    return () => {
      cancelado = true;
      clearTimeout(timer);
    };
  }, [estado, buscar, refresco]);

  const resumen = useMemo(() => {
    const enTaller = ordenes.filter(
      (o) => !['ENTREGADO', 'ANULADO'].includes(o.estadoActual)
    ).length;
    return {
      total: ordenes.length,
      enTaller,
      listas: ordenes.filter((o) => o.estadoActual === 'LISTO_PARA_ENTREGA').length,
    };
  }, [ordenes]);

  async function verDetalle(orden: OrdenServicioResumen) {
    setViendoId(orden.ordenServicioId);
    setError(null);
    try {
      setDetalle(await obtenerOrdenDetalle(orden.codigoOrden));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cargar el comprobante.');
    } finally {
      setViendoId(null);
    }
  }

  async function abrirAjustes(orden: OrdenServicioResumen) {
    setViendoId(orden.ordenServicioId);
    try {
      setAjustes(await obtenerOrdenDetalle(orden.codigoOrden));
    } catch (err) {
      mostrarToast(
        err instanceof Error ? err.message : 'No se pudo abrir los ajustes.',
        'error'
      );
    } finally {
      setViendoId(null);
    }
  }

  function cambiarEstado(orden: OrdenServicioResumen, nuevoEstado: string) {
    if (nuevoEstado === orden.estadoActual) return;

    // El backend exige motivo para anular: abrir el modal primero.
    if (nuevoEstado === 'ANULADO') {
      setAnulando(orden);
      return;
    }

    void ejecutarCambio(orden, nuevoEstado);
  }

  async function ejecutarCambio(
    orden: OrdenServicioResumen,
    nuevoEstado: string,
    comentario?: string
  ) {
    setActualizandoId(orden.ordenServicioId);
    setError(null);
    try {
      const actualizada = await cambiarEstadoOrden(orden.ordenServicioId, nuevoEstado, comentario);
      setOrdenes((prev) =>
        prev.map((o) =>
          o.ordenServicioId === orden.ordenServicioId
            ? { ...o, estadoActual: actualizada.estadoActual }
            : o
        )
      );
      mostrarToast(
        `Orden ${orden.codigoOrden} actualizada a "${
          ETIQUETAS_ESTADO[actualizada.estadoActual] ?? actualizada.estadoActual
        }".`,
        'success'
      );
    } catch (err) {
      mostrarToast(
        err instanceof Error ? err.message : 'No se pudo cambiar el estado.',
        'error'
      );
    } finally {
      setActualizandoId(null);
    }
  }

  if (detalle) {
    return (
      <ComprobanteOrdenPrint
        orden={detalle}
        onNuevaOrden={() => setDetalle(null)}
        textoVolver="Volver al listado"
      />
    );
  }

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="icon-badge">
            <ClipboardList className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-xl font-bold tracking-tight text-slate-900">
              Órdenes de Servicio
            </h2>
            <p className="text-sm text-slate-500">
              Seguimiento y control de todas las órdenes del taller.
            </p>
          </div>
        </div>
        <button type="button" onClick={() => setRefresco((n) => n + 1)} className="btn-outline">
          <RefreshCw className={`h-4 w-4 ${cargando ? 'animate-spin' : ''}`} />
          Actualizar
        </button>
      </header>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="card card-hover animate-fade-up flex items-center gap-3 p-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
            <ClipboardList className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Total</p>
            <p className="text-xl font-bold text-slate-900">
              <ContadorAnimado valor={resumen.total} />
            </p>
          </div>
        </div>
        <div
          className="card card-hover animate-fade-up flex items-center gap-3 p-4"
          style={{ animationDelay: '60ms' }}
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
            <Wrench className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              En taller
            </p>
            <p className="text-xl font-bold text-slate-900">
              <ContadorAnimado valor={resumen.enTaller} />
            </p>
          </div>
        </div>
        <div
          className="card card-hover animate-fade-up flex items-center gap-3 p-4"
          style={{ animationDelay: '120ms' }}
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
            <PackageCheck className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Listas para entrega
            </p>
            <p className="text-xl font-bold text-slate-900">
              <ContadorAnimado valor={resumen.listas} />
            </p>
          </div>
        </div>
      </div>

      <div className="card flex flex-wrap gap-3 p-4">
        <div className="relative min-w-56 flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={buscar}
            onChange={(e) => setBuscar(e.target.value)}
            placeholder="Buscar por código, cliente, DNI/RUC o serie..."
            className="field-input pl-10"
          />
        </div>
        <select
          value={estado}
          onChange={(e) => setEstado(e.target.value)}
          className="field-input w-full sm:w-56"
        >
          <option value="">Todos los estados</option>
          {ESTADOS_ORDEN.map((e) => (
            <option key={e} value={e}>
              {ETIQUETAS_ESTADO[e]}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="card overflow-x-auto">
        {cargando ? (
          <div className="animate-pulse space-y-2 p-4">
            {Array.from({ length: 6 }).map((_, indice) => (
              <div key={indice} className="grid grid-cols-8 items-center gap-4">
                <div className="skeleton h-4" />
                <div className="skeleton h-4" />
                <div className="skeleton h-4" />
                <div className="skeleton h-4" />
                <div className="skeleton h-4" />
                <div className="skeleton h-4" />
                <div className="skeleton h-4" />
                <div className="skeleton h-4" />
              </div>
            ))}
          </div>
        ) : ordenes.length === 0 ? (
          <div className="flex flex-col items-center gap-3 px-6 py-14 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
              <ClipboardList className="h-6 w-6" />
            </span>
            <div>
              <p className="text-sm font-semibold text-slate-800">Sin órdenes para mostrar</p>
              <p className="text-xs text-slate-500">
                No se encontraron órdenes con los filtros aplicados.
              </p>
            </div>
          </div>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50/80">
              <tr>
                <th className="table-th">Código</th>
                <th className="table-th">Cliente</th>
                <th className="table-th">Equipo</th>
                <th className="table-th">Técnico</th>
                <th className="table-th">Estado</th>
                <th className="table-th">Ingreso</th>
                <th className="table-th">Entrega est.</th>
                <th className="table-th text-right">Total</th>
                <th className="table-th text-right">Ver</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {ordenes.map((orden) => {
                const transiciones = TRANSICIONES[orden.estadoActual] ?? [];
                const puedeCambiar =
                  esJefe ||
                  orden.usuarioAsignadoId === miUsuarioId ||
                  orden.usuarioReceptorId === miUsuarioId;
                const tipo = tipoEquipoDesdeDescripcion(orden.equipoDescripcion);
                const Icono = ICONO_EQUIPO[tipo] ?? ICONO_EQUIPO.Equipo;

                return (
                  <tr key={orden.ordenServicioId} className="align-top transition hover:bg-slate-50">
                    <td
                      className={`border-l-4 px-4 py-3 ${
                        BORDER_ESTADO[orden.estadoActual] ?? 'border-l-slate-200'
                      }`}
                    >
                      <p className="font-semibold text-slate-900">{orden.codigoOrden}</p>
                      <span
                        className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ring-1 ${
                          CHIP_PRIORIDAD[orden.prioridad] ?? CHIP_PRIORIDAD.NORMAL
                        }`}
                      >
                        {orden.prioridad}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-slate-800">{orden.clienteNombre}</p>
                      <p className="text-xs text-slate-500">
                        {orden.clienteTipoDocumento} {orden.clienteNumeroDocumento}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                            COLOR_EQUIPO[tipo] ?? COLOR_EQUIPO.Equipo
                          }`}
                        >
                          <Icono className="h-4 w-4" />
                        </span>
                        <div className="min-w-0">
                          <p className="max-w-48 truncate text-slate-700">
                            {orden.equipoDescripcion}
                          </p>
                          {orden.equiposCantidad > 1 && (
                            <span className="mt-0.5 inline-flex rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 ring-1 ring-slate-200">
                              {orden.equiposCantidad} equipos
                            </span>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[10px] font-bold text-slate-600">
                          {iniciales(orden.tecnicoNombre)}
                        </span>
                        <span className="text-slate-700">{nombreCorto(orden.tecnicoNombre)}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="space-y-1.5">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ${
                            CLASES_ESTADO[orden.estadoActual] ??
                            'bg-slate-100 text-slate-700 ring-slate-200'
                          }`}
                        >
                          {ETIQUETAS_ESTADO[orden.estadoActual] ?? orden.estadoActual}
                        </span>
                        {transiciones.length > 0 && puedeCambiar ? (
                          <select
                            value={orden.estadoActual}
                            disabled={actualizandoId === orden.ordenServicioId}
                            onChange={(e) => void cambiarEstado(orden, e.target.value)}
                            className="field-input-sm"
                          >
                            <option value={orden.estadoActual}>Cambiar a...</option>
                            {transiciones.map((t) => (
                              <option key={t} value={t}>
                                {ETIQUETAS_ESTADO[t]}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <p className="text-[11px] text-slate-400">
                            {transiciones.length === 0 ? 'Estado final' : 'Solo lectura'}
                          </p>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {new Date(orden.fechaIngreso).toLocaleString('es-PE', {
                        dateStyle: 'short',
                        timeStyle: 'short',
                      })}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {orden.fechaEstimadaEntrega ? (
                        new Date(orden.fechaEstimadaEntrega).toLocaleString('es-PE', {
                          dateStyle: 'short',
                          timeStyle: 'short',
                        })
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="num px-4 py-3 text-right font-semibold text-slate-800">
                      S/ {orden.totalConIgv.toFixed(2)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {puedeCambiar && !['ENTREGADO', 'ANULADO'].includes(orden.estadoActual) && (
                          <button
                            type="button"
                            onClick={() => void abrirAjustes(orden)}
                            disabled={viendoId === orden.ordenServicioId}
                            className="btn-outline px-2.5 py-1.5 text-xs"
                            title="Ajustes posteriores a la emisión"
                          >
                            <Wrench className="h-3.5 w-3.5" />
                            Ajustes
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void verDetalle(orden)}
                          disabled={viendoId === orden.ordenServicioId}
                          className="btn-outline px-2.5 py-1.5 text-xs"
                        >
                          {viendoId === orden.ordenServicioId ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Eye className="h-3.5 w-3.5" />
                          )}
                          Ver
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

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

      {ajustes && (
        <AjustesOrdenModal
          orden={ajustes}
          onCerrar={() => setAjustes(null)}
          onGuardado={(actualizada) => {
            setAjustes(null);
            setOrdenes((prev) =>
              prev.map((o) =>
                o.ordenServicioId === actualizada.ordenServicioId
                  ? {
                      ...o,
                      prioridad: actualizada.prioridad,
                      fechaEstimadaEntrega: actualizada.fechaEstimadaEntrega,
                      totalConIgv: actualizada.totales.totalConIgv,
                    }
                  : o
              )
            );
          }}
        />
      )}
    </div>
  );
}
