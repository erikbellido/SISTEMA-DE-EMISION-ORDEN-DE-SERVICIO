import { useEffect, useState } from 'react';
import { useFieldArray, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Boxes,
  CheckCircle2,
  ClipboardList,
  Copy,
  Laptop,
  Loader2,
  Plus,
  Printer,
  Search,
  Trash2,
  UserCheck,
  Wrench,
} from 'lucide-react';
import {
  ordenServicioSchema,
  type OrdenServicioFormValues,
} from '../schemas/ordenServicioSchema';
import { useAuth } from '../auth/AuthContext';
import { consultarClientePorDocumento, emitirOrdenServicio } from '../services/api';
import { normalizarTelefono } from '../lib/telefono';
import type {
  CatalogosRecepcion,
  CatalogoItemSimple,
  OrdenServicioDto,
} from '../types/ordenServicio';

interface Props {
  catalogos: CatalogosRecepcion;
  onOrdenEmitida: (orden: OrdenServicioDto) => void;
}

const MAX_EQUIPOS = 5;

const normalizarTexto = (valor: string) =>
  valor
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

// Marcas que la tienda atiende según el tipo de equipo (sin entrada = todas)
const MARCA_GENERICA = 'Genérico / Compatible';
const MARCA_OTRO = 'Otro / Ensamblado';

const MARCAS_POR_TIPO: Record<string, string[]> = {
  impresora: ['Epson', 'Canon', 'Brother', 'HP', MARCA_GENERICA],
  monitor: ['LG', 'Samsung', 'Acer', 'Dell', 'HP', 'Asus', MARCA_GENERICA],
  laptop: ['Lenovo', 'HP', 'Dell', 'Asus', 'Acer', 'Apple', 'MSI', 'Samsung'],
  'pc de escritorio': [
    'Lenovo',
    'HP',
    'Dell',
    'Asus',
    'Acer',
    'Apple',
    'MSI',
    'Samsung',
    MARCA_GENERICA,
    MARCA_OTRO,
  ],
  'all-in-one': ['Lenovo', 'HP', 'Dell', 'Asus', 'Acer', 'Apple', 'MSI', 'Samsung', 'LG', MARCA_GENERICA],
};

// Marcas que ya tienen un tipo asignado; las que se agreguen luego en
// Catálogos se muestran en todos los tipos para que nunca queden ocultas.
const MARCAS_CONOCIDAS = new Set(
  Object.values(MARCAS_POR_TIPO).flat().map(normalizarTexto)
);

// Equipos con sistema operativo: solo ellos piden clave/patrón de acceso
const TIPOS_CON_CLAVE = ['laptop', 'pc de escritorio', 'all-in-one'];

export function OrdenServicioForm({ catalogos, onOrdenEmitida }: Props) {
  const { sesion } = useAuth();
  const [buscandoDoc, setBuscandoDoc] = useState(false);
  const [estadoBusqueda, setEstadoBusqueda] = useState<{
    tipo: 'cache' | 'externo' | 'manual' | 'error';
    mensaje: string;
  } | null>(null);
  const [errorEnvio, setErrorEnvio] = useState<string | null>(null);

  const miUsuarioId = sesion?.usuario.usuarioId ?? catalogos.tecnicos[0]?.usuarioId ?? 1;

  function equipoVacio(tipoEquipoId?: number): OrdenServicioFormValues['equipos'][number] {
    const tipoId = tipoEquipoId ?? catalogos.tiposEquipo[0]?.id ?? 1;
    const marcasPermitidas = marcasDisponibles(tipoId);
    return {
      tipoEquipoId: tipoId,
      marcaId: marcasPermitidas[0]?.id ?? catalogos.marcas[0]?.id ?? 1,
      modelo: '',
      color: '',
      fallaReportada: '',
      diagnosticoTecnico: '',
      accesoriosEntregados: '',
      claveAccesoEquipo: '',
      esGarantiaTienda: false,
      checklist: catalogos.itemsChecklist.map((item) => ({
        itemChecklistId: item.id,
        descripcion: item.nombre,
        estadoItem: 'OK' as const,
        observacion: '',
      })),
    };
  }

  function marcasDisponibles(tipoEquipoId: number): CatalogoItemSimple[] {
    const tipoNombre = normalizarTexto(
      catalogos.tiposEquipo.find((t) => t.id === tipoEquipoId)?.nombre ?? ''
    );
    const permitidas = MARCAS_POR_TIPO[tipoNombre];
    if (!permitidas) return catalogos.marcas;
    const posicion = new Map(
      permitidas.map((nombre, indice) => [normalizarTexto(nombre), indice])
    );
    return catalogos.marcas
      .filter((m) => {
        const clave = normalizarTexto(m.nombre);
        return posicion.has(clave) || !MARCAS_CONOCIDAS.has(clave);
      })
      .sort(
        (a, b) =>
          (posicion.get(normalizarTexto(a.nombre)) ?? Number.MAX_SAFE_INTEGER) -
          (posicion.get(normalizarTexto(b.nombre)) ?? Number.MAX_SAFE_INTEGER)
      );
  }

  const {
    register,
    control,
    handleSubmit,
    setValue,
    getValues,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<OrdenServicioFormValues>({
    resolver: zodResolver(ordenServicioSchema),
    defaultValues: {
      cliente: {
        tipoDocumento: 'DNI',
        numeroDocumento: '',
        nombres: '',
        direccionFiscal: '',
        telefono: '',
        origenDatos: 'MANUAL',
      },
      equipos: [equipoVacio()],
      usuarioReceptorId: miUsuarioId,
      usuarioAsignadoId: miUsuarioId,
      prioridad: 'NORMAL',
      tipoIntervencion: 'REPARACION',
      fechaEstimadaEntrega: '',
      detalles: [],
    },
  });

  const {
    fields: equiposFields,
    append: appendEquipo,
    remove: removeEquipo,
  } = useFieldArray({ control, name: 'equipos' });
  const {
    fields: detalleFields,
    append: appendDetalle,
    remove: removeDetalle,
  } = useFieldArray({ control, name: 'detalles' });

  const tipoDocumento = watch('cliente.tipoDocumento');
  const numeroDocumento = watch('cliente.numeroDocumento');
  const detallesWatch = watch('detalles');
  const equiposWatch = watch('equipos');
  const registroTelefono = register('cliente.telefono');

  // El técnico que inicia sesión queda asignado automáticamente como responsable
  useEffect(() => {
    setValue('usuarioReceptorId', miUsuarioId);
    setValue('usuarioAsignadoId', miUsuarioId);
  }, [miUsuarioId, setValue]);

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
      setValue(
        'cliente.nombres',
        data.nombreCompleto ||
          [data.nombres, data.apellidoPaterno, data.apellidoMaterno].filter(Boolean).join(' '),
        { shouldValidate: true }
      );
      setValue('cliente.direccionFiscal', data.direccionFiscal ?? '');
      setValue('cliente.telefono', normalizarTelefono(data.telefono), { shouldValidate: true });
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

  function cambiarTipoEquipo(index: number, valor: string) {
    const tipoId = Number(valor) || 0;
    const permitidas = marcasDisponibles(tipoId);
    const marcaActual = getValues(`equipos.${index}.marcaId`);
    if (!permitidas.some((m) => m.id === marcaActual)) {
      setValue(`equipos.${index}.marcaId`, permitidas[0]?.id ?? catalogos.marcas[0]?.id ?? 1, {
        shouldValidate: true,
      });
    }

    const tipoNombre = normalizarTexto(
      catalogos.tiposEquipo.find((t) => t.id === tipoId)?.nombre ?? ''
    );
    if (!TIPOS_CON_CLAVE.includes(tipoNombre)) {
      setValue(`equipos.${index}.claveAccesoEquipo`, '');
    }
  }

  function copiarFallaDesdePrimero(index: number) {
    setValue(`equipos.${index}.fallaReportada`, getValues('equipos.0.fallaReportada'), {
      shouldValidate: true,
    });
  }

  function agregarEquipo() {
    if (equiposFields.length >= MAX_EQUIPOS) return;
    appendEquipo(equipoVacio());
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

  // Cálculo en vivo del presupuesto en Soles (PEN). Es una orden de
  // servicio: se muestra el total sin desglose de IGV.
  const totalEstimado = (detallesWatch ?? []).reduce((acc, item) => {
    const bruto = (Number(item.cantidad) || 0) * (Number(item.precioUnitario) || 0);
    const desc = Number(item.descuento) || 0;
    return acc + Math.max(0, bruto - desc);
  }, 0);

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
      <section className="card p-5 sm:p-6">
        <div className="section-head">
          <div className="flex items-center gap-3">
            <div className="icon-badge">
              <UserCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                1. Identificación del Cliente
              </h2>
              <p className="text-xs text-slate-500">Documento, nombres y contacto del cliente.</p>
            </div>
          </div>

          {estadoBusqueda && (
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${
                estadoBusqueda.tipo === 'cache'
                  ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                  : estadoBusqueda.tipo === 'externo'
                    ? 'bg-brand-50 text-brand-700 ring-1 ring-brand-200'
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
            <label className="field-label">Tipo Doc.</label>
            <select
              {...register('cliente.tipoDocumento')}
              className="field-input"
            >
              <option value="DNI">DNI (8)</option>
              <option value="RUC">RUC (11)</option>
            </select>
          </div>

          <div className="md:col-span-4">
            <label className="field-label">
              Número de {tipoDocumento}
            </label>
            <div className="flex gap-2">
              <input
                {...register('cliente.numeroDocumento')}
                maxLength={11}
                placeholder={tipoDocumento === 'DNI' ? 'Ej. 72345678' : 'Ej. 20601234567'}
                className="field-input"
              />
              <button
                type="button"
                onClick={() => void ejecutarBusquedaDocumento()}
                disabled={buscandoDoc}
                className="btn-primary shrink-0 px-4 py-2.5"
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

          <div className="md:col-span-6">
            <label className="field-label">
              {tipoDocumento === 'DNI' ? 'Nombres y Apellidos' : 'Razón Social'}
            </label>
            <input
              {...register('cliente.nombres')}
              placeholder={
                tipoDocumento === 'DNI' ? 'Ej. Juan Carlos Pérez Gómez' : 'Ej. Inversiones ABC S.A.C.'
              }
              className="field-input"
            />
            {errors.cliente?.nombres && (
              <p className="mt-1 text-xs text-red-600">{errors.cliente.nombres.message}</p>
            )}
          </div>

          {tipoDocumento === 'RUC' && (
            <div className="md:col-span-6">
              <label className="field-label">
                Dirección Fiscal
              </label>
              <input
                {...register('cliente.direccionFiscal')}
                className="field-input"
              />
            </div>
          )}

          <div className="md:col-span-6">
            <label className="field-label">
              Teléfono / WhatsApp
            </label>
            <input
              {...registroTelefono}
              onChange={(event) => {
                event.target.value = normalizarTelefono(event.target.value);
                void registroTelefono.onChange(event);
              }}
              inputMode="numeric"
              autoComplete="tel"
              placeholder="Ej. 987654321"
              className="field-input"
            />
            <p className="mt-1 text-xs text-slate-400">Celular de 9 dígitos, empieza con 9.</p>
            {errors.cliente?.telefono && (
              <p className="mt-1 text-xs text-red-600">{errors.cliente.telefono.message}</p>
            )}
          </div>
        </div>
      </section>

      {/* 2. EQUIPOS RECIBIDOS (uno o varios por orden) */}
      <section className="card p-5 sm:p-6">
        <div className="section-head">
          <div className="flex items-center gap-3">
            <div className="icon-badge">
              <Laptop className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                2. Equipos Recibidos
              </h2>
              <p className="text-xs text-slate-500">
                Una sola orden puede agrupar hasta {MAX_EQUIPOS} equipos con el mismo código y QR.
              </p>
            </div>
          </div>
          <span className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-800 ring-1 ring-brand-100">
            <UserCheck className="h-3.5 w-3.5" />
            Responsable: {sesion?.usuario.nombreCompleto ?? '—'}
          </span>
        </div>

        <div className="space-y-4">
          {equiposFields.map((field, index) => {
            const equipoActual = equiposWatch?.[index];
            const tipoSeleccionado = equipoActual?.tipoEquipoId ?? field.tipoEquipoId;
            const marcasPermitidas = marcasDisponibles(tipoSeleccionado);
            const tipoNombre = normalizarTexto(
              catalogos.tiposEquipo.find((t) => t.id === tipoSeleccionado)?.nombre ?? ''
            );
            const requiereClave = TIPOS_CON_CLAVE.includes(tipoNombre);
            const marcaSeleccionadaId = equipoActual?.marcaId ?? field.marcaId;
            const esMarcaOtro =
              normalizarTexto(
                catalogos.marcas.find((m) => m.id === marcaSeleccionadaId)?.nombre ?? ''
              ) === normalizarTexto(MARCA_OTRO);
            const registroTipo = register(`equipos.${index}.tipoEquipoId`, {
              valueAsNumber: true,
            });
            const errorEquipo = errors.equipos?.[index];

            return (
              <div
                key={field.id}
                className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4"
              >
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-800 text-xs font-bold text-white">
                      {index + 1}
                    </span>
                    <h3 className="text-sm font-bold text-slate-900">
                      Equipo {index + 1}
                      {equipoActual?.modelo ? (
                        <span className="ml-2 font-medium text-slate-500">
                          {equipoActual.modelo}
                        </span>
                      ) : null}
                    </h3>
                  </div>
                  <div className="flex items-center gap-2">
                    {index > 0 && (
                      <button
                        type="button"
                        onClick={() => copiarFallaDesdePrimero(index)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 transition hover:border-brand-300 hover:text-brand-800"
                        title="Copiar la falla reportada del equipo 1"
                      >
                        <Copy className="h-3.5 w-3.5" />
                        Copiar falla del equipo 1
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => removeEquipo(index)}
                      disabled={equiposFields.length === 1}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-semibold text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
                      title="Quitar este equipo de la orden"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Quitar
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
                  <div className="md:col-span-3">
                    <label className="field-label">Tipo de Equipo</label>
                    <select
                      {...registroTipo}
                      onChange={(event) => {
                        void registroTipo.onChange(event);
                        cambiarTipoEquipo(index, event.target.value);
                      }}
                      className="field-input"
                    >
                      {catalogos.tiposEquipo.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.nombre}
                        </option>
                      ))}
                    </select>
                    {errorEquipo?.tipoEquipoId && (
                      <p className="mt-1 text-xs text-red-600">
                        {errorEquipo.tipoEquipoId.message}
                      </p>
                    )}
                  </div>

                  <div className="md:col-span-3">
                    <label className="field-label">Marca</label>
                    <select
                      {...register(`equipos.${index}.marcaId`, { valueAsNumber: true })}
                      className="field-input"
                    >
                      {marcasPermitidas.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.nombre}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="md:col-span-3">
                    <label className="field-label">Modelo</label>
                    <input
                      {...register(`equipos.${index}.modelo`)}
                      placeholder={esMarcaOtro ? 'Ej. Ensamblado Core i5 / Ryzen 5' : 'Ej. IdeaPad Slim 3'}
                      className="field-input"
                    />
                    {errorEquipo?.modelo && (
                      <p className="mt-1 text-xs text-red-600">{errorEquipo.modelo.message}</p>
                    )}
                    {esMarcaOtro && (
                      <p className="mt-1 text-[11px] text-slate-500">
                        PC armada: describa la configuración en Modelo.
                      </p>
                    )}
                  </div>

                  <div className="md:col-span-3">
                    <label className="field-label">Color</label>
                    <input
                      {...register(`equipos.${index}.color`)}
                      placeholder="Gris / Negro"
                      className="field-input"
                    />
                  </div>

                  <div className={requiereClave ? 'md:col-span-6' : 'md:col-span-12'}>
                    <label className="field-label">Accesorios Entregados</label>
                    <input
                      {...register(`equipos.${index}.accesoriosEntregados`)}
                      placeholder="Cargador original, mochila, mouse..."
                      className="field-input"
                    />
                  </div>

                  {requiereClave && (
                    <div className="md:col-span-6">
                      <label className="field-label">Clave / Patrón de Acceso</label>
                      <input
                        {...register(`equipos.${index}.claveAccesoEquipo`)}
                        placeholder="PIN / Contraseña / Sin clave"
                        className="field-input"
                      />
                    </div>
                  )}

                  <div className="md:col-span-6">
                    <label className="field-label">Falla Reportada por el Cliente</label>
                    <textarea
                      {...register(`equipos.${index}.fallaReportada`)}
                      rows={2}
                      placeholder="Ej. No enciende al presionar botón power, parpadea LED de carga..."
                      className="field-input"
                    />
                    {errorEquipo?.fallaReportada && (
                      <p className="mt-1 text-xs text-red-600">
                        {errorEquipo.fallaReportada.message}
                      </p>
                    )}
                  </div>

                  <div className="md:col-span-6">
                    <label className="field-label">Diagnóstico Preliminar del Técnico</label>
                    <textarea
                      {...register(`equipos.${index}.diagnosticoTecnico`)}
                      rows={2}
                      placeholder="Observación técnica inicial en recepción..."
                      className="field-input"
                    />
                  </div>

                  <div className="md:col-span-12">
                    <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-700">
                      <input
                        type="checkbox"
                        {...register(`equipos.${index}.esGarantiaTienda`)}
                        className="h-4 w-4 rounded border-slate-300 accent-brand-700"
                      />
                      Equipo ingresa por Garantía de Tienda
                    </label>
                  </div>
                </div>

                <details className="group mt-3 rounded-xl border border-slate-200 bg-white" open={index === 0}>
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3 py-2.5 text-xs font-bold uppercase tracking-wide text-slate-600">
                    <span className="flex items-center gap-1.5">
                      <ClipboardList className="h-3.5 w-3.5 text-brand-700" />
                      Checklist físico del equipo {index + 1}
                      <span className="font-medium normal-case tracking-normal text-slate-400">
                        ({catalogos.itemsChecklist.length} ítems)
                      </span>
                    </span>
                    <span className="text-[11px] font-medium normal-case tracking-normal text-brand-700 group-open:hidden">
                      Mostrar
                    </span>
                    <span className="hidden text-[11px] font-medium normal-case tracking-normal text-brand-700 group-open:inline">
                      Ocultar
                    </span>
                  </summary>
                  <div className="divide-y divide-slate-100 border-t border-slate-100 px-3 pb-2">
                    {catalogos.itemsChecklist.map((item, itemIndex) => (
                      <div
                        key={item.id}
                        className="grid grid-cols-1 items-center gap-3 py-2 md:grid-cols-12"
                      >
                        <div className="text-sm font-medium text-slate-700 md:col-span-5">
                          {item.nombre}
                        </div>
                        <div className="md:col-span-3">
                          <select
                            {...register(
                              `equipos.${index}.checklist.${itemIndex}.estadoItem`
                            )}
                            className="field-input-sm font-medium"
                          >
                            <option value="OK">OK (Conforme)</option>
                            <option value="DANADO">DAÑADO / Rayado</option>
                            <option value="FALTANTE">FALTANTE</option>
                            <option value="NO_APLICA">NO APLICA</option>
                          </select>
                        </div>
                        <div className="md:col-span-4">
                          <input
                            {...register(
                              `equipos.${index}.checklist.${itemIndex}.observacion`
                            )}
                            placeholder="Observación física opcional..."
                            className="field-input-sm"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </details>
              </div>
            );
          })}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={agregarEquipo}
            disabled={equiposFields.length >= MAX_EQUIPOS}
            className="btn-outline border-brand-200 text-brand-800 hover:bg-brand-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            Agregar otro equipo
          </button>
          <span className="text-xs text-slate-500">
            {equiposFields.length} de {MAX_EQUIPOS} equipos en esta orden
          </span>
        </div>

      </section>

      {/* 3. ASIGNACIÓN, PRIORIDAD Y PLAZO (a nivel de toda la orden) */}
      <section className="card p-5 sm:p-6">
        <div className="section-head">
          <div className="flex items-center gap-3">
            <div className="icon-badge">
              <Boxes className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                3. Asignación, Prioridad y Plazo
              </h2>
              <p className="text-xs text-slate-500">
                Aplica a todos los equipos de esta orden: un solo estado y un solo QR.
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
          <div className="md:col-span-4">
            <label className="field-label">Tipo de Intervención</label>
            <select
              {...register('tipoIntervencion')}
              className="field-input"
            >
              <option value="DIAGNOSTICO">Diagnóstico</option>
              <option value="MANTENIMIENTO">Mantenimiento</option>
              <option value="REPARACION">Reparación</option>
              <option value="REPOTENCIACION">Repotenciación (upgrade)</option>
            </select>
          </div>

          <div className="md:col-span-4">
            <label className="field-label">Prioridad</label>
            <select
              {...register('prioridad')}
              className="field-input"
            >
              <option value="BAJA">Baja</option>
              <option value="NORMAL">Normal</option>
              <option value="ALTA">Alta</option>
              <option value="URGENTE">Urgente</option>
            </select>
          </div>

          <div className="md:col-span-4">
            <label className="field-label">Fecha Estimada de Entrega</label>
            <input
              {...register('fechaEstimadaEntrega')}
              type="datetime-local"
              className="field-input"
            />
          </div>
        </div>
      </section>

      {/* 4. DETALLE PRESUPUESTADO DE SERVICIOS Y REPUESTOS */}
      <section className="card p-5 sm:p-6">
        <div className="section-head">
          <div className="flex items-center gap-3">
            <div className="icon-badge">
              <Wrench className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                4. Presupuesto Inicial / Servicios y Repuestos (PEN)
              </h2>
              <p className="text-xs text-slate-500">
                Presupuesto compartido de la orden (todos los equipos).
              </p>
            </div>
          </div>
          <button type="button" onClick={agregarConcepto} className="btn-outline border-brand-200 text-brand-800 hover:bg-brand-50">
            <Plus className="h-4 w-4" />
            Agregar Concepto
          </button>
        </div>

        {detalleFields.length === 0 ? (
          <p className="rounded-xl border border-dashed border-brand-200 bg-brand-50/50 p-6 text-center text-sm text-slate-500">
            Sin conceptos agregados aún. Puede agregar diagnóstico, mano de obra o repuestos ahora,
            o registrarlos luego tras la evaluación técnica.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/70 text-[11px] uppercase tracking-wider text-slate-500">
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
                          className="field-input-sm"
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
                          className="field-input-sm"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          {...register(`detalles.${index}.precioUnitario`, { valueAsNumber: true })}
                          className="field-input-sm"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          {...register(`detalles.${index}.descuento`, { valueAsNumber: true })}
                          className="field-input-sm"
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

        <div className="mt-5 flex justify-end border-t border-slate-100 pt-5">
          <div className="w-full max-w-xs rounded-2xl bg-gradient-to-br from-brand-950 to-brand-800 px-5 py-4 text-brand-100 shadow-lg shadow-brand-900/20">
            <div className="flex items-center justify-between text-base font-bold text-white">
              <span>Total Estimado</span>
              <span>S/ {totalEstimado.toFixed(2)}</span>
            </div>
          </div>
        </div>
      </section>

      {errorEnvio && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {errorEnvio}
        </div>
      )}

      <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:justify-end">
        <button type="submit" disabled={isSubmitting} className="btn-primary px-7 py-3.5 text-base">
          {isSubmitting ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Printer className="h-4 w-4" />
          )}
          Emitir Orden de Servicio e Imprimir
        </button>
      </div>
    </form>
  );
}
