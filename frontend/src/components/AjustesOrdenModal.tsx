import { useEffect, useState } from 'react';
import { Loader2, Plus, SlidersHorizontal, Trash2, X } from 'lucide-react';
import { actualizarOrden, obtenerCatalogosRecepcion } from '../services/api';
import type { ConceptoCatalogo, OrdenServicioDto } from '../types/ordenServicio';
import { useToast } from './Toasts';

const PRIORIDADES = ['BAJA', 'NORMAL', 'ALTA', 'URGENTE'] as const;

interface AjustesOrdenModalProps {
  orden: OrdenServicioDto;
  onCerrar: () => void;
  onGuardado: (orden: OrdenServicioDto) => void;
}

interface LineaNueva {
  conceptoId: number;
  cantidad: number;
  precioUnitario: number;
}

function aDateTimeLocal(valor: string | null): string {
  if (!valor) return '';
  const fecha = new Date(valor);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${fecha.getFullYear()}-${pad(fecha.getMonth() + 1)}-${pad(fecha.getDate())}T${pad(
    fecha.getHours()
  )}:${pad(fecha.getMinutes())}`;
}

/**
 * Ajustes posteriores a la emisión: presupuesto (agregar conceptos),
 * prioridad, plazo estimado y diagnóstico por equipo.
 * No permite cambiar datos del cliente ni equipos ya emitidos.
 */
export function AjustesOrdenModal({ orden, onCerrar, onGuardado }: AjustesOrdenModalProps) {
  const { mostrarToast } = useToast();
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [conceptos, setConceptos] = useState<ConceptoCatalogo[]>([]);

  const [prioridad, setPrioridad] = useState<string>(orden.prioridad);
  const [fechaEstimada, setFechaEstimada] = useState(aDateTimeLocal(orden.fechaEstimadaEntrega));
  const [diagnosticos, setDiagnosticos] = useState<Record<number, string>>(() =>
    Object.fromEntries(
      orden.equipos.map((e) => [e.ordenServicioEquipoId, e.diagnosticoTecnico ?? ''])
    )
  );
  const [lineas, setLineas] = useState<LineaNueva[]>([]);
  const [nuevaLinea, setNuevaLinea] = useState<LineaNueva>({
    conceptoId: 0,
    cantidad: 1,
    precioUnitario: 0,
  });

  useEffect(() => {
    obtenerCatalogosRecepcion()
      .then((c) => setConceptos(c.conceptos))
      .catch(() => mostrarToast('No se pudieron cargar los catálogos.', 'error'))
      .finally(() => setCargando(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function agregarLinea() {
    const concepto = conceptos.find((c) => c.conceptoId === nuevaLinea.conceptoId);
    if (!concepto) {
      mostrarToast('Seleccione un concepto del catálogo.', 'error');
      return;
    }
    if (nuevaLinea.cantidad <= 0 || nuevaLinea.precioUnitario < 0) {
      mostrarToast('Cantidad y precio deben ser válidos.', 'error');
      return;
    }
    setLineas((prev) => [...prev, { ...nuevaLinea }]);
    setNuevaLinea({ conceptoId: 0, cantidad: 1, precioUnitario: 0 });
  }

  async function guardar() {
    setGuardando(true);
    try {
      const actualizada = await actualizarOrden(orden.ordenServicioId, {
        prioridad,
        fechaEstimadaEntrega: fechaEstimada ? new Date(fechaEstimada).toISOString() : null,
        diagnosticos: orden.equipos.map((e) => ({
          ordenServicioEquipoId: e.ordenServicioEquipoId,
          diagnosticoTecnico: (diagnosticos[e.ordenServicioEquipoId] ?? '').trim() || null,
        })),
        detallesAgregar: lineas.map((l) => ({
          conceptoId: l.conceptoId,
          cantidad: l.cantidad,
          precioUnitario: l.precioUnitario,
        })),
      });
      mostrarToast(`Ajustes guardados en ${orden.codigoOrden}.`, 'success');
      onGuardado(actualizada);
    } catch (err) {
      mostrarToast(err instanceof Error ? err.message : 'No se pudieron guardar los ajustes.', 'error');
    } finally {
      setGuardando(false);
    }
  }

  const totalNuevo = lineas.reduce((acc, l) => acc + l.cantidad * l.precioUnitario, 0);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget && !guardando) onCerrar();
      }}
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-2xl bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 p-5">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
              <SlidersHorizontal className="h-5 w-5" />
            </span>
            <div>
              <h3 className="text-base font-bold text-slate-900">Ajustes de {orden.codigoOrden}</h3>
              <p className="text-xs text-slate-500">
                Presupuesto, prioridad, plazo y diagnósticos tras la emisión.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCerrar}
            disabled={guardando}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
            aria-label="Cerrar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-5 overflow-y-auto p-5">
          {cargando ? (
            <div className="flex items-center justify-center gap-2 py-10 text-sm text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin" /> Cargando catálogos...
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <label className="block">
                  <span className="field-label">Prioridad</span>
                  <select
                    value={prioridad}
                    onChange={(e) => setPrioridad(e.target.value)}
                    className="field-input"
                  >
                    {PRIORIDADES.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="field-label">Fecha estimada de entrega</span>
                  <input
                    type="datetime-local"
                    value={fechaEstimada}
                    onChange={(e) => setFechaEstimada(e.target.value)}
                    className="field-input"
                  />
                </label>
              </div>

              {orden.equipos.length > 0 && (
                <div>
                  <p className="field-label mb-2">Diagnóstico técnico por equipo</p>
                  <div className="space-y-3">
                    {orden.equipos.map((e, i) => (
                      <label key={e.ordenServicioEquipoId} className="block">
                        <span className="mb-1 block text-xs font-medium text-slate-600">
                          Equipo {i + 1}: {e.tipoEquipo} {e.marca} {e.modelo}
                          {e.numeroSerie ? ` · S/N ${e.numeroSerie}` : ''}
                        </span>
                        <textarea
                          rows={2}
                          value={diagnosticos[e.ordenServicioEquipoId] ?? ''}
                          onChange={(ev) =>
                            setDiagnosticos((prev) => ({
                              ...prev,
                              [e.ordenServicioEquipoId]: ev.target.value,
                            }))
                          }
                          className="field-input resize-none"
                          placeholder="Diagnóstico del equipo..."
                        />
                      </label>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <p className="field-label mb-2">Agregar conceptos al presupuesto</p>
                <div className="grid grid-cols-12 items-end gap-2">
                  <select
                    value={nuevaLinea.conceptoId}
                    onChange={(e) => {
                      const id = Number(e.target.value);
                      const concepto = conceptos.find((c) => c.conceptoId === id);
                      setNuevaLinea({
                        conceptoId: id,
                        cantidad: nuevaLinea.cantidad,
                        precioUnitario: concepto ? Number(concepto.precioBase) : 0,
                      });
                    }}
                    className="field-input col-span-12 md:col-span-6"
                  >
                    <option value={0}>Seleccione un concepto...</option>
                    {conceptos.map((c) => (
                      <option key={c.conceptoId} value={c.conceptoId}>
                        [{c.tipoConcepto}] {c.descripcion} (S/ {Number(c.precioBase).toFixed(2)})
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={1}
                    step="1"
                    value={nuevaLinea.cantidad}
                    onChange={(e) =>
                      setNuevaLinea((p) => ({ ...p, cantidad: Number(e.target.value) }))
                    }
                    className="field-input col-span-4 md:col-span-2"
                    aria-label="Cantidad"
                  />
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={nuevaLinea.precioUnitario}
                    onChange={(e) =>
                      setNuevaLinea((p) => ({ ...p, precioUnitario: Number(e.target.value) }))
                    }
                    className="field-input col-span-4 md:col-span-2"
                    aria-label="Precio unitario"
                  />
                  <button
                    type="button"
                    onClick={agregarLinea}
                    className="btn-outline col-span-4 md:col-span-2"
                  >
                    <Plus className="h-4 w-4" /> Agregar
                  </button>
                </div>

                {lineas.length > 0 && (
                  <ul className="mt-3 divide-y divide-slate-100 rounded-xl border border-slate-200">
                    {lineas.map((l, i) => {
                      const concepto = conceptos.find((c) => c.conceptoId === l.conceptoId);
                      return (
                        <li key={i} className="flex items-center justify-between gap-2 px-3 py-2 text-sm">
                          <span className="text-slate-700">
                            {concepto?.descripcion ?? `#${l.conceptoId}`} · {l.cantidad} × S/{' '}
                            {l.precioUnitario.toFixed(2)}
                          </span>
                          <button
                            type="button"
                            onClick={() => setLineas((prev) => prev.filter((_, j) => j !== i))}
                            className="rounded-lg p-1 text-red-500 transition hover:bg-red-50"
                            aria-label="Quitar línea"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </li>
                      );
                    })}
                    <li className="flex justify-between px-3 py-2 text-sm font-semibold text-slate-800">
                      <span>Adicional al presupuesto</span>
                      <span className="num">S/ {totalNuevo.toFixed(2)}</span>
                    </li>
                  </ul>
                )}
              </div>
            </>
          )}
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-200 p-5">
          <button type="button" onClick={onCerrar} disabled={guardando} className="btn-outline">
            Cancelar
          </button>
          <button type="button" onClick={() => void guardar()} disabled={guardando || cargando} className="btn-primary">
            {guardando && <Loader2 className="h-4 w-4 animate-spin" />}
            Guardar ajustes
          </button>
        </div>
      </div>
    </div>
  );
}
