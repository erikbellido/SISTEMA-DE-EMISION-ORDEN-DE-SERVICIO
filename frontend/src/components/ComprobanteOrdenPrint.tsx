import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { ArrowLeft, Printer } from 'lucide-react';
import { EMPRESA } from '../config/empresa';
import type { OrdenServicioDto } from '../types/ordenServicio';

/** Fin de la garantía de 30 días calendario desde la entrega real. */
function finGarantia30Dias(fechaEntregaReal: string): string {
  const fin = new Date(new Date(fechaEntregaReal).getTime() + 30 * 24 * 60 * 60 * 1000);
  return fin.toLocaleDateString('es-PE', { dateStyle: 'long' });
}

interface Props {
  orden: OrdenServicioDto;
  onNuevaOrden: () => void;
  textoVolver?: string;
}

type FormatoImpresion = 'a5' | 'ticket80';

export function ComprobanteOrdenPrint({
  orden,
  onNuevaOrden,
  textoVolver = 'Nueva Orden de Servicio',
}: Props) {
  const [formato, setFormato] = useState<FormatoImpresion>('a5');
  const tokenSeguimiento = orden.tokenSeguimiento ?? '';
  const urlSeguimiento = `${window.location.origin}/seguimiento/${orden.codigoOrden}${
    tokenSeguimiento ? `?t=${encodeURIComponent(tokenSeguimiento)}` : ''
  }`;
  const fechaFormateada = new Date(orden.fechaIngreso).toLocaleString('es-PE', {
    dateStyle: 'short',
    timeStyle: 'short',
  });
  const entregaFormateada = orden.fechaEstimadaEntrega
    ? new Date(orden.fechaEstimadaEntrega).toLocaleString('es-PE', {
        dateStyle: 'short',
        timeStyle: 'short',
      })
    : null;

  return (
    <div className="space-y-4">
      {/* Barra de controles (oculta al imprimir) */}
      <div className="no-print card flex flex-wrap items-center justify-between gap-3 p-4">
        <button type="button" onClick={onNuevaOrden} className="btn-outline">
          <ArrowLeft className="h-4 w-4" />
          {textoVolver}
        </button>

        <div className="flex items-center gap-3">
          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setFormato('a5')}
              className={`rounded-lg px-3 py-1.5 transition ${
                formato === 'a5'
                  ? 'bg-white text-brand-800 shadow-sm'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              Formato A5 (148mm)
            </button>
            <button
              type="button"
              onClick={() => setFormato('ticket80')}
              className={`rounded-lg px-3 py-1.5 transition ${
                formato === 'ticket80'
                  ? 'bg-white text-brand-800 shadow-sm'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              Ticket Térmico 80mm
            </button>
          </div>

          <button type="button" onClick={() => window.print()} className="btn-primary">
            <Printer className="h-4 w-4" />
            Imprimir Comprobante
          </button>
        </div>
      </div>

      {/* Área imprimible */}
      <div
        className={`print-sheet mx-auto border border-slate-300 bg-white text-slate-900 shadow-md ${
          formato === 'a5'
            ? 'print-sheet--a5 max-w-[148mm] p-6 text-xs'
            : 'print-sheet--ticket80 max-w-[80mm] p-3 font-mono text-[11px]'
        }`}
      >
        {/* Cabecera */}
        <header className="flex items-start justify-between gap-3 border-b border-dashed border-slate-400 pb-3">
          <div className="flex items-start gap-2.5">
            <img
              src="/logo-tecsin.jpg"
              alt="TECSIN"
              className={`shrink-0 rounded-md object-contain ${formato === 'a5' ? 'h-12 w-12' : 'h-10 w-10'}`}
            />
            <div>
              <h1 className="text-sm font-bold uppercase leading-snug tracking-wide">
                {EMPRESA.nombre}
              </h1>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                Soporte Técnico
              </p>
              <p className="text-[11px] text-slate-600">
                {EMPRESA.ruc} | {EMPRESA.direccion}
              </p>
              <p className="text-[11px] text-slate-600">{EMPRESA.telefono}</p>
              <div className="mt-2 inline-block rounded border border-slate-800 px-2 py-0.5 font-bold">
                ORDEN DE SERVICIO: {orden.codigoOrden}
              </div>
            </div>
          </div>

          <div className="flex flex-col items-center">
            <QRCodeSVG value={urlSeguimiento} size={formato === 'a5' ? 68 : 56} />
            <span className="mt-1 text-[9px] text-slate-500">Escanea para seguimiento</span>
          </div>
        </header>

        {/* Datos Generales y Cliente */}
        <section className="mt-3 grid grid-cols-1 gap-2 border-b border-dashed border-slate-300 pb-2.5 sm:grid-cols-2">
          <div>
            <p>
              <span className="font-semibold">Cliente:</span> {orden.cliente.nombreCompleto}
            </p>
            <p>
              <span className="font-semibold">{orden.cliente.tipoDocumento}:</span>{' '}
              {orden.cliente.numeroDocumento}
            </p>
            {orden.cliente.telefono && (
              <p>
                <span className="font-semibold">Tel/WA:</span> {orden.cliente.telefono}
              </p>
            )}
          </div>
          <div>
            <p>
              <span className="font-semibold">Fecha Ingreso:</span> {fechaFormateada}
            </p>
            <p>
              <span className="font-semibold">Entrega estimada:</span>{' '}
              {entregaFormateada ?? 'Por confirmar'}
            </p>
            <p>
              <span className="font-semibold">Estado:</span> {orden.estadoActual} (Prioridad:{' '}
              {orden.prioridad})
            </p>
            <p>
              <span className="font-semibold">Técnico:</span> {orden.tecnicoAsignadoNombre}
            </p>
          </div>
        </section>

        {/* Detalle de los Equipos */}
        <section className="mt-2.5 border-b border-dashed border-slate-300 pb-2.5">
          <p className="font-bold uppercase">
            Equipos Recibidos ({orden.equipos.length})
          </p>
          <div className="mt-1 space-y-2">
            {orden.equipos.map((equipo, indice) => {
              const itemsConObservacion = equipo.checklist.filter(
                (item) =>
                  item.estadoItem !== 'OK' ||
                  (item.observacion !== null && item.observacion.trim() !== '')
              );
              return (
                <div
                  key={`${equipo.equipoClienteId}-${indice}`}
                  className="border-l-2 border-slate-300 pl-2"
                >
                  <p className="font-semibold">
                    {indice + 1}. {equipo.tipoEquipo} {equipo.marca} — Modelo: {equipo.modelo}
                  </p>
                  <p>
                    Color: {equipo.color ?? 'N/E'} | Garantía Tienda:{' '}
                    {equipo.esGarantiaTienda ? 'SÍ' : 'NO'}
                  </p>
                  <p>
                    <span className="font-semibold">Accesorios:</span>{' '}
                    {equipo.accesoriosEntregados || 'Ninguno'}
                  </p>
                  <p>
                    <span className="font-semibold">Falla Reportada:</span> {equipo.fallaReportada}
                  </p>
                  {equipo.diagnosticoTecnico && (
                    <p>
                      <span className="font-semibold">Diagnóstico Inicial:</span>{' '}
                      {equipo.diagnosticoTecnico}
                    </p>
                  )}
                  {equipo.checklist.length > 0 && (
                    <p className="mt-0.5 text-[10px]">
                      <span className="font-semibold">Estado físico:</span>{' '}
                      {itemsConObservacion.length === 0
                        ? 'Todo conforme (OK)'
                        : itemsConObservacion
                            .map(
                              (item) =>
                                `${item.descripcion} [${item.estadoItem}${
                                  item.observacion ? ` ${item.observacion}` : ''
                                }]`
                            )
                            .join(' · ')}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Detalle Económico */}
        {orden.detalles.length > 0 && (
          <section className="mt-2.5 border-b border-dashed border-slate-300 pb-2.5">
            <p className="mb-1 font-bold uppercase">Conceptos Presupuestados (S/)</p>
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-slate-300">
                  <th className="py-0.5">Descripción</th>
                  <th className="py-0.5 text-right">Cant</th>
                  <th className="py-0.5 text-right">Importe</th>
                </tr>
              </thead>
              <tbody>
                {orden.detalles.map((d) => (
                  <tr key={d.detalleId}>
                    <td className="py-0.5 pr-1">{d.descripcion}</td>
                    <td className="py-0.5 text-right">{d.cantidad}</td>
                    <td className="py-0.5 text-right">{d.subtotalLinea.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="mt-1.5 text-right">
              <p className="text-xs font-bold">TOTAL: S/ {orden.totales.totalConIgv.toFixed(2)}</p>
            </div>
          </section>
        )}

        {/* Cláusulas de Garantía y Abandono */}
        <section className="mt-2.5 text-[10px] leading-tight text-slate-700">
          <p className="font-bold uppercase">Condiciones del Servicio y Garantía</p>
          {orden.estadoActual === 'ENTREGADO' && orden.fechaEntregaReal && (
            <p className="mt-1 rounded bg-emerald-50 px-1.5 py-0.5 font-semibold text-emerald-800">
              Garantía de 30 días calendario vigente hasta el{' '}
              {finGarantia30Dias(orden.fechaEntregaReal)}
            </p>
          )}
          <ol className="mt-1 list-decimal space-y-0.5 pl-4">
            <li>
              El cliente declara haber respaldado su información; la tienda no se responsabiliza
              por pérdida de datos en diagnósticos o formateos.
            </li>
            <li>
              Toda reparación cuenta con 30 días de garantía únicamente sobre la falla atendida y
              repuestos reemplazados (no cubre golpes, humedad ni sobrecargas).
            </li>
            <li>
              Pasados 30 días calendario desde el aviso de equipo listo sin ser recogido, se
              aplicará tarifa de almacenaje; a los 90 días se considerará en abandono conforme a
              política interna.
            </li>
          </ol>
        </section>

        {/* Firmas de Conformidad */}
        <footer className="mt-8 grid grid-cols-2 gap-6 pt-4 text-center text-[10px]">
          <div className="border-t border-slate-700 pt-1">
            <p className="font-semibold">Firma del Cliente</p>
            <p>
              {orden.cliente.tipoDocumento}: {orden.cliente.numeroDocumento}
            </p>
          </div>
          <div className="border-t border-slate-700 pt-1">
            <p className="font-semibold">Recibido por (Soporte)</p>
            <p>{orden.receptorNombre}</p>
          </div>
        </footer>
      </div>
    </div>
  );
}
