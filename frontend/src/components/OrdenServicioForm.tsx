import { useEffect, useState } from 'react';
import { useFieldArray, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  CheckCircle2,
  ClipboardList,
  Laptop,
  Loader2,
  Plus,
  Search,
  Trash2,
  UserCheck,
  Wrench,
} from 'lucide-react';
import {
  ordenServicioSchema,
  type OrdenServicioFormValues,
} from '../schemas/ordenServicioSchema';
import { consultarClientePorDocumento, emitirOrdenServicio } from '../services/api';
import type { CatalogosRecepcion, OrdenServicioDto } from '../types/ordenServicio';

interface Props {
  catalogos: CatalogosRecepcion;
  onOrdenEmitida: (orden: OrdenServicioDto) => void;
}

export function OrdenServicioForm({ catalogos, onOrdenEmitida }: Props) {
  const [buscandoDoc, setBuscandoDoc] = useState(false);
  const [estadoBusqueda, setEstadoBusqueda] = useState<{
    tipo: 'cache' | 'externo' | 'manual' | 'error';
    mensaje: string;
  } | null>(null);
  const [errorEnvio, setErrorEnvio] = useState<string | null>(null);

  const primerReceptorId = catalogos.tecnicos[0]?.usuarioId ?? 1;
  const primerTecnicoId =
    catalogos.tecnicos.find((t) => t.rolCodigo === 'TECNICO')?.usuarioId ?? primerReceptorId;

  const {
    register,
    control,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<OrdenServicioFormValues>({
    resolver: zodResolver(ordenServicioSchema),
    defaultValues: {
      cliente: {
        tipoDocumento: 'DNI',
        numeroDocumento: '',
        nombres: '',
        apellidoPaterno: '',
        apellidoMaterno: '',
        direccionFiscal: '',
        telefono: '',
        correo: '',
        origenDatos: 'MANUAL',
      },
      equipo: {
        tipoEquipoId: catalogos.tiposEquipo[0]?.id ?? 1,
        marcaId: catalogos.marcas[0]?.id ?? 1,
        modelo: '',
        numeroSerie: '',
        color: '',
      },
      usuarioReceptorId: primerReceptorId,
      usuarioAsignadoId: primerTecnicoId,
      prioridad: 'NORMAL',
      fallaReportada: '',
      diagnosticoTecnico: '',
      accesoriosEntregados: '',
      claveAccesoEquipo: '',
      fechaEstimadaEntrega: '',
      esGarantiaTienda: false,
      checklist: catalogos.itemsChecklist.map((item) => ({
        itemChecklistId: item.id,
        descripcion: item.nombre,
        estadoItem: 'OK',
        observacion: '',
      })),
      detalles: [],
    },
  });

  const { fields: checklistFields } = useFieldArray({ control, name: 'checklist' });
  const {
    fields: detalleFields,
    append: appendDetalle,
    remove: removeDetalle,
  } = useFieldArray({ control, name: 'detalles' });

  const tipoDocumento = watch('cliente.tipoDocumento');
  const numeroDocumento = watch('cliente.numeroDocumento');
  const detallesWatch = watch('detalles');

  // Auto-detecta DNI (8) o RUC (11) y dispara búsqueda reactiva
  useEffect(() => {
    const limpio = numeroDocumento?.trim() ?? '';
    if (!/^\d+$/.test(limpio)) return;

    if (limpio.length === 8 && tipoDocumento !== 'DNI') {
      setValue('cliente.tipoDocumento', 'DNI');
    } else if (limpio.length === 11 && tipoDocumento !== 'RUC') {
      setValue('cliente.tipoDocumento', 'RUC');
    }

    if (limpio.length === 8 || limpio.length === 11) {
      const timer = setTimeout(() => {
        void ejecutarBusquedaDocumento(limpio);
      }, 350);
      return () => clearTimeout(timer);
    }
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [numeroDocumento]);

  async function ejecutarBusquedaDocumento(docParam?: string) {
    const numero = (docParam ?? numeroDocumento ?? '').trim();
    if (numero.length !== 8 && numero.length !== 11) {
      setEstadoBusqueda({
        tipo: 'error',
        mensaje: 'Ingrese 8 dígitos para DNI o 11 dígitos para RUC.',
      });
      return;
    }

    setBuscandoDoc(true);
    setEstadoBusqueda(null);
    try {
      const data = await consultarClientePorDocumento(numero);
      setValue('cliente.tipoDocumento', data.tipoDocumento, { shouldValidate: true });
      setValue('cliente.nombres', data.nombres, { shouldValidate: true });
      setValue('cliente.apellidoPaterno', data.apellidoPaterno ?? '', { shouldValidate: true });
      setValue('cliente.apellidoMaterno', data.apellidoMaterno ?? '');
      setValue('cliente.direccionFiscal', data.direccionFiscal ?? '');
      setValue('cliente.telefono', data.telefono ?? '');
      setValue('cliente.correo', data.correo ?? '');
      setValue('cliente.origenDatos', data.origenDatos);

      setEstadoBusqueda({
        tipo: data.desdeCacheLocal ? 'cache' : 'externo',
        mensaje: data.desdeCacheLocal
          ? `Autocompletado desde caché local SQL Server (${data.origenDatos}).`
          : `Consultado en ${data.origenDatos} y guardado en caché local.`,
      });
    } catch (err) {
      setValue('cliente.origenDatos', 'MANUAL');
      setEstadoBusqueda({
        tipo: 'manual',
        mensaje:
          err instanceof Error
            ? `${err.message} Complete los datos manualmente.`
            : 'No se pudo consultar. Complete los datos manualmente.',
      });
    } finally {
      setBuscandoDoc(false);
    }
  }

  function agregarConcepto() {
    const primero = catalogos.conceptos[0];
    if (!primero) return;
    appendDetalle({
      conceptoId: primero.conceptoId,
      cantidad: 1,
      precioUnitario: primero.precioBase,
      descuento: 0,
      notaDetalle: '',
    });
  }

  function handleConceptoChange(index: number, conceptoIdStr: string) {
    const id = Number(conceptoIdStr);
    const encontrado = catalogos.conceptos.find((c) => c.conceptoId === id);
    setValue(`detalles.${index}.conceptoId`, id);
    if (encontrado) {
      setValue(`detalles.${index}.precioUnitario`, encontrado.precioBase);
    }
  }

  // Cálculo en vivo en Soles (PEN) con IGV 18% incluido
  const totalConIgv = (detallesWatch ?? []).reduce((acc, item) => {
    const bruto = (Number(item.cantidad) || 0) * (Number(item.precioUnitario) || 0);
    const desc = Number(item.descuento) || 0;
    return acc + Math.max(0, bruto - desc);
  }, 0);
  const subTotalGravado = totalConIgv / 1.18;
  const igv18 = totalConIgv - subTotalGravado;

  async function onSubmit(values: OrdenServicioFormValues) {
    setErrorEnvio(null);
    try {
      const ordenCreada = await emitirOrdenServicio(values);
      onOrdenEmitida(ordenCreada);
    } catch (err) {
      setErrorEnvio(err instanceof Error ? err.message : 'Error al emitir la orden de servicio.');
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      {/* 1. IDENTIFICACIÓN DEL CLIENTE (DNI / RUC) */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <UserCheck className="h-5 w-5 text-blue-600" />
            <h2 className="text-base font-semibold text-slate-800">
              1. Identificación del Cliente (RENIEC / SUNAT)
            </h2>
          </div>

          {estadoBusqueda && (
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${
                estadoBusqueda.tipo === 'cache'
                  ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                  : estadoBusqueda.tipo === 'externo'
                    ? 'bg-blue-50 text-blue-700 ring-1 ring-blue-200'
                    : estadoBusqueda.tipo === 'manual'
                      ? 'bg-amber-50 text-amber-800 ring-1 ring-amber-200'
                      : 'bg-red-50 text-red-700 ring-1 ring-red-200'
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {estadoBusqueda.mensaje}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
          <div className="md:col-span-2">
            <label className="mb-1 block text-xs font-medium text-slate-600">Tipo Doc.</label>
            <select
              {...register('cliente.tipoDocumento')}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            >
              <option value="DNI">DNI (8)</option>
              <option value="RUC">RUC (11)</option>
            </select>
          </div>

          <div className="md:col-span-4">
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Número de {tipoDocumento}
            </label>
            <div className="flex gap-2">
              <input
                {...register('cliente.numeroDocumento')}
                maxLength={11}
                placeholder={tipoDocumento === 'DNI' ? 'Ej. 72345678' : 'Ej. 20601234567'}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => void ejecutarBusquedaDocumento()}
                disabled={buscandoDoc}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
              >
                {buscandoDoc ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Search className="h-4 w-4" />
                )}
                Buscar
              </button>
            </div>
            {errors.cliente?.numeroDocumento && (
              <p className="mt-1 text-xs text-red-600">{errors.cliente.numeroDocumento.message}</p>
            )}
          </div>

          <div className={tipoDocumento === 'DNI' ? 'md:col-span-6' : 'md:col-span-6'}>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              {tipoDocumento === 'DNI' ? 'Nombres' : 'Razón Social'}
            </label>
            <input
              {...register('cliente.nombres')}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
            {errors.cliente?.nombres && (
              <p className="mt-1 text-xs text-red-600">{errors.cliente.nombres.message}</p>
            )}
          </div>

          {tipoDocumento === 'DNI' ? (
            <>
              <div className="md:col-span-3">
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  Apellido Paterno
                </label>
                <input
                  {...register('cliente.apellidoPaterno')}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
                {errors.cliente?.apellidoPaterno && (
                  <p className="mt-1 text-xs text-red-600">
                    {errors.cliente.apellidoPaterno.message}
                  </p>
                )}
              </div>

              <div className="md:col-span-3">
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  Apellido Materno
                </label>
                <input
                  {...register('cliente.apellidoMaterno')}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>
            </>
          ) : (
            <div className="md:col-span-6">
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Dirección Fiscal (SUNAT)
              </label>
              <input
                {...register('cliente.direccionFiscal')}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>
          )}

          <div className="md:col-span-3">
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Teléfono / WhatsApp
            </label>
            <input
              {...register('cliente.telefono')}
              placeholder="Ej. 987654321"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
            {errors.cliente?.telefono && (
              <p className="mt-1 text-xs text-red-600">{errors.cliente.telefono.message}</p>
            )}
          </div>

          <div className="md:col-span-3">
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Correo Electrónico
            </label>
            <input
              {...register('cliente.correo')}
              type="email"
              placeholder="cliente@correo.com"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
            {errors.cliente?.correo && (
              <p className="mt-1 text-xs text-red-600">{errors.cliente.correo.message}</p>
            )}
          </div>
        </div>
      </section>

      {/* 2. DATOS DEL EQUIPO Y DIAGNÓSTICO INICIAL */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center gap-2 border-b border-slate-100 pb-3">
          <Laptop className="h-5 w-5 text-blue-600" />
          <h2 className="text-base font-semibold text-slate-800">
            2. Datos del Equipo, Asignación y Falla Reportada
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
          <div className="md:col-span-3">
            <label className="mb-1 block text-xs font-medium text-slate-600">Tipo de Equipo</label>
            <select
              {...register('equipo.tipoEquipoId', { valueAsNumber: true })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            >
              {catalogos.tiposEquipo.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.nombre}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <label className="mb-1 block text-xs font-medium text-slate-600">Marca</label>
            <select
              {...register('equipo.marcaId', { valueAsNumber: true })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            >
              {catalogos.marcas.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.nombre}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <label className="mb-1 block text-xs font-medium text-slate-600">Modelo</label>
            <input
              {...register('equipo.modelo')}
              placeholder="Ej. IdeaPad Slim 3"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
            {errors.equipo?.modelo && (
              <p className="mt-1 text-xs text-red-600">{errors.equipo.modelo.message}</p>
            )}
          </div>

          <div className="md:col-span-3">
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Número de Serie (S/N)
            </label>
            <input
              {...register('equipo.numeroSerie')}
              placeholder="Ej. PF3X9K12"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="md:col-span-2">
            <label className="mb-1 block text-xs font-medium text-slate-600">Color</label>
            <input
              {...register('equipo.color')}
              placeholder="Gris / Negro"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="md:col-span-4">
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Accesorios Entregados
            </label>
            <input
              {...register('accesoriosEntregados')}
              placeholder="Cargador original, mochila, mouse..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="md:col-span-3">
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Clave / Patrón de Acceso
            </label>
            <input
              {...register('claveAccesoEquipo')}
              placeholder="PIN / Contraseña / Sin clave"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="md:col-span-3">
            <label className="mb-1 block text-xs font-medium text-slate-600">Prioridad</label>
            <select
              {...register('prioridad')}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            >
              <option value="BAJA">Baja</option>
              <option value="NORMAL">Normal</option>
              <option value="ALTA">Alta</option>
              <option value="URGENTE">Urgente</option>
            </select>
          </div>

          <div className="md:col-span-4">
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Técnico Responsable
            </label>
            <select
              {...register('usuarioAsignadoId', { valueAsNumber: true })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            >
              {catalogos.tecnicos.map((tec) => (
                <option key={tec.usuarioId} value={tec.usuarioId}>
                  {tec.nombreCompleto} {tec.especialidad ? `(${tec.especialidad})` : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-4">
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Fecha Estimada de Entrega
            </label>
            <input
              {...register('fechaEstimadaEntrega')}
              type="datetime-local"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="flex items-end pb-2 md:col-span-4">
            <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-700">
              <input
                type="checkbox"
                {...register('esGarantiaTienda')}
                className="h-4 w-4 rounded border-slate-300 text-blue-600"
              />
              Equipo ingresa por Garantía de Tienda
            </label>
          </div>

          <div className="md:col-span-6">
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Falla Reportada por el Cliente
            </label>
            <textarea
              {...register('fallaReportada')}
              rows={2}
              placeholder="Ej. No enciende al presionar botón power, parpadea LED de carga..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
            {errors.fallaReportada && (
              <p className="mt-1 text-xs text-red-600">{errors.fallaReportada.message}</p>
            )}
          </div>

          <div className="md:col-span-6">
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Diagnóstico Preliminar del Técnico
            </label>
            <textarea
              {...register('diagnosticoTecnico')}
              rows={2}
              placeholder="Observación técnica inicial en recepción..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>
        </div>
      </section>

      {/* 3. CHECKLIST FÍSICO DE RECEPCIÓN */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center gap-2 border-b border-slate-100 pb-3">
          <ClipboardList className="h-5 w-5 text-blue-600" />
          <h2 className="text-base font-semibold text-slate-800">
            3. Checklist de Estado Físico al Ingreso
          </h2>
        </div>

        <div className="divide-y divide-slate-100">
          {checklistFields.map((field, idx) => (
            <div
              key={field.id}
              className="grid grid-cols-1 items-center gap-3 py-2.5 md:grid-cols-12"
            >
              <div className="text-sm font-medium text-slate-700 md:col-span-5">
                {field.descripcion}
              </div>
              <div className="md:col-span-3">
                <select
                  {...register(`checklist.${idx}.estadoItem`)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium focus:border-blue-500 focus:outline-none"
                >
                  <option value="OK">OK (Conforme)</option>
                  <option value="DANADO">DAÑADO / Rayado</option>
                  <option value="FALTANTE">FALTANTE</option>
                  <option value="NO_APLICA">NO APLICA</option>
                </select>
              </div>
              <div className="md:col-span-4">
                <input
                  {...register(`checklist.${idx}.observacion`)}
                  placeholder="Observación física opcional..."
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 4. DETALLE PRESUPUESTADO DE SERVICIOS Y REPUESTOS */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <Wrench className="h-5 w-5 text-blue-600" />
            <h2 className="text-base font-semibold text-slate-800">
              4. Presupuesto Inicial / Servicios y Repuestos (PEN)
            </h2>
          </div>
          <button
            type="button"
            onClick={agregarConcepto}
            className="inline-flex items-center gap-1.5 rounded-lg border border-blue-600 px-3 py-1.5 text-xs font-semibold text-blue-600 hover:bg-blue-50"
          >
            <Plus className="h-4 w-4" />
            Agregar Concepto
          </button>
        </div>

        {detalleFields.length === 0 ? (
          <p className="rounded-lg bg-slate-50 p-4 text-center text-sm text-slate-500">
            Sin conceptos agregados aún. Puede agregar diagnóstico, mano de obra o repuestos ahora,
            o registrarlos luego tras la evaluación técnica.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-2 pr-2">Servicio / Repuesto</th>
                  <th className="w-24 py-2 px-2">Cant.</th>
                  <th className="w-32 py-2 px-2">P. Unit (S/)</th>
                  <th className="w-28 py-2 px-2">Desc. (S/)</th>
                  <th className="w-28 py-2 px-2 text-right">Subtotal</th>
                  <th className="w-10 py-2 pl-2"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {detalleFields.map((field, index) => {
                  const row = detallesWatch?.[index];
                  const sub = Math.max(
                    0,
                    (Number(row?.cantidad) || 0) * (Number(row?.precioUnitario) || 0) -
                      (Number(row?.descuento) || 0)
                  );
                  return (
                    <tr key={field.id}>
                      <td className="py-2 pr-2">
                        <select
                          {...register(`detalles.${index}.conceptoId`, { valueAsNumber: true })}
                          onChange={(e) => handleConceptoChange(index, e.target.value)}
                          className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                        >
                          {catalogos.conceptos.map((c) => (
                            <option key={c.conceptoId} value={c.conceptoId}>
                              [{c.tipoConcepto}] {c.codigo} - {c.descripcion} (S/{' '}
                              {c.precioBase.toFixed(2)})
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="number"
                          step="0.01"
                          min="0.01"
                          {...register(`detalles.${index}.cantidad`, { valueAsNumber: true })}
                          className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          {...register(`detalles.${index}.precioUnitario`, { valueAsNumber: true })}
                          className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          {...register(`detalles.${index}.descuento`, { valueAsNumber: true })}
                          className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
                        />
                      </td>
                      <td className="py-2 px-2 text-right font-semibold text-slate-700">
                        S/ {sub.toFixed(2)}
                      </td>
                      <td className="py-2 pl-2 text-right">
                        <button
                          type="button"
                          onClick={() => removeDetalle(index)}
                          className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                          title="Quitar línea"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="mt-4 flex flex-col items-end gap-1 border-t border-slate-100 pt-4 text-sm">
          <div className="flex w-64 justify-between text-slate-600">
            <span>Op. Gravada:</span>
            <span>S/ {subTotalGravado.toFixed(2)}</span>
          </div>
          <div className="flex w-64 justify-between text-slate-600">
            <span>IGV (18%):</span>
            <span>S/ {igv18.toFixed(2)}</span>
          </div>
          <div className="flex w-64 justify-between text-base font-bold text-slate-900">
            <span>Total Estimado (PEN):</span>
            <span>S/ {totalConIgv.toFixed(2)}</span>
          </div>
        </div>
      </section>

      {errorEnvio && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {errorEnvio}
        </div>
      )}

      <div className="flex justify-end gap-3">
        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-60"
        >
          {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
          Emitir Orden de Servicio e Imprimir
        </button>
      </div>
    </form>
  );
}
