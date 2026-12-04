import { useEffect, useState, type FormEvent } from 'react';
import { Boxes, Loader2, Plus, Power, Tag, Wrench } from 'lucide-react';
import {
  cambiarActivoConcepto,
  crearConcepto,
  crearMarca,
  crearTipoEquipo,
  obtenerCatalogosAdmin,
} from '../services/api';
import type { CatalogosAdmin as CatalogosAdminData } from '../types/ordenServicio';
import { useToast } from './Toasts';

const CONCEPTO_INICIAL = {
  tipoConcepto: 'SERVICIO' as 'SERVICIO' | 'REPUESTO',
  codigo: '',
  descripcion: '',
  precioBase: '',
};

export function CatalogosAdmin() {
  const { mostrarToast } = useToast();
  const [data, setData] = useState<CatalogosAdminData | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [nuevoTipo, setNuevoTipo] = useState('');
  const [nuevaMarca, setNuevaMarca] = useState('');
  const [concepto, setConcepto] = useState(CONCEPTO_INICIAL);
  const [guardando, setGuardando] = useState(false);
  const [ocupadoId, setOcupadoId] = useState<number | null>(null);

  async function cargar() {
    setCargando(true);
    try {
      setData(await obtenerCatalogosAdmin());
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudieron cargar los catálogos.');
    } finally {
      setCargando(false);
    }
  }

  useEffect(() => {
    void cargar();
  }, []);

  async function agregarTipo(event: FormEvent) {
    event.preventDefault();
    setGuardando(true);
    setError(null);
    try {
      const creado = await crearTipoEquipo(nuevoTipo.trim());
      mostrarToast(`Tipo de equipo "${creado.nombre}" agregado.`);
      setNuevoTipo('');
      await cargar();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo agregar el tipo de equipo.');
    } finally {
      setGuardando(false);
    }
  }

  async function agregarMarca(event: FormEvent) {
    event.preventDefault();
    setGuardando(true);
    setError(null);
    try {
      const creado = await crearMarca(nuevaMarca.trim());
      mostrarToast(`Marca "${creado.nombre}" agregada.`);
      setNuevaMarca('');
      await cargar();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo agregar la marca.');
    } finally {
      setGuardando(false);
    }
  }

  async function agregarConcepto(event: FormEvent) {
    event.preventDefault();
    const precio = Number(concepto.precioBase);
    if (!Number.isFinite(precio) || precio < 0) {
      setError('Ingrese un precio base válido (mayor o igual a 0).');
      return;
    }

    setGuardando(true);
    setError(null);
    try {
      const creado = await crearConcepto({
        tipoConcepto: concepto.tipoConcepto,
        codigo: concepto.codigo.trim().toUpperCase(),
        descripcion: concepto.descripcion.trim(),
        precioBase: precio,
      });
      mostrarToast(`Concepto "${creado.codigo}" agregado.`);
      setConcepto(CONCEPTO_INICIAL);
      await cargar();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo agregar el concepto.');
    } finally {
      setGuardando(false);
    }
  }

  async function alternarConcepto(conceptoId: number, activo: boolean) {
    setOcupadoId(conceptoId);
    setError(null);
    try {
      await cambiarActivoConcepto(conceptoId, !activo);
      mostrarToast(`Concepto ${activo ? 'desactivado' : 'activado'}.`);
      await cargar();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cambiar el estado del concepto.');
    } finally {
      setOcupadoId(null);
    }
  }

  if (cargando) {
    return (
      <div className="card flex items-center justify-center gap-2 p-10 text-sm text-slate-500">
        <Loader2 className="h-4 w-4 animate-spin" /> Cargando catálogos...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <header className="flex items-center gap-3">
        <div className="icon-badge">
          <Boxes className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900">Catálogos del Taller</h2>
          <p className="text-sm text-slate-500">
            Mantenga tipos de equipo, marcas y conceptos de servicio/repuesto utilizados en las órdenes.
          </p>
        </div>
      </header>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Tipos de equipo */}
        <section className="card p-5">
          <div className="mb-4 flex items-center gap-3 border-b border-slate-100 pb-4">
            <div className="icon-badge h-9 w-9 rounded-lg">
              <Boxes className="h-4 w-4" />
            </div>
            <h3 className="text-base font-bold text-slate-900">Tipos de equipo</h3>
          </div>
          <form onSubmit={agregarTipo} className="mb-4 flex gap-2">
            <input
              value={nuevoTipo}
              onChange={(e) => setNuevoTipo(e.target.value)}
              required
              minLength={2}
              maxLength={60}
              placeholder="Ej. Proyector"
              className="field-input flex-1"
            />
            <button
              type="submit"
              disabled={guardando}
              className="btn-primary px-3.5"
            >
              <Plus className="h-4 w-4" /> Agregar
            </button>
          </form>
          <ul className="divide-y divide-slate-100">
            {data?.tiposEquipo.map((t) => (
              <li key={t.id} className="py-2 text-sm text-slate-700">
                {t.nombre}
              </li>
            ))}
          </ul>
        </section>

        {/* Marcas */}
        <section className="card p-5">
          <div className="mb-4 flex items-center gap-3 border-b border-slate-100 pb-4">
            <div className="icon-badge h-9 w-9 rounded-lg">
              <Tag className="h-4 w-4" />
            </div>
            <h3 className="text-base font-bold text-slate-900">Marcas</h3>
          </div>
          <form onSubmit={agregarMarca} className="mb-4 flex gap-2">
            <input
              value={nuevaMarca}
              onChange={(e) => setNuevaMarca(e.target.value)}
              required
              minLength={2}
              maxLength={60}
              placeholder="Ej. Epson"
              className="field-input flex-1"
            />
            <button
              type="submit"
              disabled={guardando}
              className="btn-primary px-3.5"
            >
              <Plus className="h-4 w-4" /> Agregar
            </button>
          </form>
          <ul className="divide-y divide-slate-100">
            {data?.marcas.map((m) => (
              <li key={m.id} className="py-2 text-sm text-slate-700">
                {m.nombre}
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* Conceptos */}
      <section className="card p-5 sm:p-6">
        <div className="section-head">
          <div className="flex items-center gap-3">
            <div className="icon-badge">
              <Wrench className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Conceptos de servicio y repuestos
              </h3>
              <p className="text-xs text-slate-500">Precios base usados en el presupuesto de las órdenes.</p>
            </div>
          </div>
        </div>

        <form onSubmit={agregarConcepto} className="mb-5 grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="md:col-span-2">
            <label className="field-label">Tipo</label>
            <select
              value={concepto.tipoConcepto}
              onChange={(e) =>
                setConcepto((prev) => ({
                  ...prev,
                  tipoConcepto: e.target.value as 'SERVICIO' | 'REPUESTO',
                }))
              }
              className="field-input"
            >
              <option value="SERVICIO">Servicio</option>
              <option value="REPUESTO">Repuesto</option>
            </select>
          </div>
          <div className="md:col-span-2">
            <label className="field-label">Código</label>
            <input
              value={concepto.codigo}
              onChange={(e) => setConcepto((prev) => ({ ...prev, codigo: e.target.value }))}
              required
              minLength={2}
              maxLength={30}
              placeholder="SRV-01"
              className="field-input uppercase"
            />
          </div>
          <div className="md:col-span-5">
            <label className="field-label">Descripción</label>
            <input
              value={concepto.descripcion}
              onChange={(e) => setConcepto((prev) => ({ ...prev, descripcion: e.target.value }))}
              required
              minLength={3}
              maxLength={150}
              placeholder="Mano de obra por diagnóstico"
              className="field-input"
            />
          </div>
          <div className="md:col-span-2">
            <label className="field-label">Precio (S/)</label>
            <input
              type="number"
              min={0}
              step="0.01"
              value={concepto.precioBase}
              onChange={(e) => setConcepto((prev) => ({ ...prev, precioBase: e.target.value }))}
              required
              className="field-input"
            />
          </div>
          <div className="flex items-end md:col-span-1">
            <button
              type="submit"
              disabled={guardando}
              title="Agregar concepto"
              className="btn-primary px-3 py-2.5"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
        </form>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50/70">
              <tr>
                <th className="table-th pl-0">Código</th>
                <th className="table-th">Tipo</th>
                <th className="table-th">Descripción</th>
                <th className="table-th text-right">Precio</th>
                <th className="table-th text-center">Estado</th>
                <th className="table-th pr-0 text-right">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data?.conceptos.map((c) => (
                <tr key={c.conceptoId} className={`transition hover:bg-brand-50/40 ${c.activo ? '' : 'text-slate-400'}`}>
                  <td className="py-2 pr-2 font-medium">{c.codigo}</td>
                  <td className="py-2 px-2 text-xs">{c.tipoConcepto}</td>
                  <td className="py-2 px-2">{c.descripcion}</td>
                  <td className="py-2 px-2 text-right">S/ {c.precioBase.toFixed(2)}</td>
                  <td className="py-2 px-2 text-center text-xs">{c.activo ? 'Activo' : 'Inactivo'}</td>
                  <td className="py-2 pl-2 text-right">
                    <button
                      type="button"
                      onClick={() => void alternarConcepto(c.conceptoId, c.activo)}
                      disabled={ocupadoId === c.conceptoId}
                      className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-medium disabled:opacity-60 ${
                        c.activo
                          ? 'border-red-200 text-red-700 hover:bg-red-50'
                          : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                      }`}
                    >
                      {ocupadoId === c.conceptoId ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Power className="h-3.5 w-3.5" />
                      )}
                      {c.activo ? 'Desactivar' : 'Activar'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
