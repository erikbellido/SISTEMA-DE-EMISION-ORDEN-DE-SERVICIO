import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { ArrowLeft, Printer } from 'lucide-react';
import type { OrdenServicioDto } from '../types/ordenServicio';

interface Props {
  orden: OrdenServicioDto;
  onNuevaOrden: () => void;
}

type FormatoImpresion = 'a5' | 'ticket80';

export function ComprobanteOrdenPrint({ orden, onNuevaOrden }: Props) {
  const [formato, setFormato] = useState<FormatoImpresion>('a5');
  const urlSeguimiento = `${window.location.origin}/seguimiento/${orden.codigoOrden}`;
  const fechaFormateada = new Date(orden.fechaIngreso).toLocaleString('es-PE', {
    dateStyle: 'short',
    timeStyle: 'short',
  });

  return (
    <div className="space-y-4">
      {/* Barra de controles (oculta al imprimir) */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <button
          type="button"
          onClick={onNuevaOrden}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" />
          Nueva Orden de Servicio
        </button>

        <div className="flex items-center gap-3">
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-1 text-xs font-medium">
            <button
              type="button"
              onClick={() => setFormato('a5')}
              className={`rounded-md px-3 py-1.5 ${
                formato === 'a5' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-600'
              }`}
            >
              Formato A5 (148mm)
            </button>
            <button
              type="button"
              onClick={() => setFormato('ticket80')}
              className={`rounded-md px-3 py-1.5 ${
                formato === 'ticket80' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-600'
              }`}
            >
              Ticket Térmico 80mm
            </button>
          </div>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
          >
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
          <div>
            <h1 className="text-sm font-bold uppercase tracking-wide">
              TECHSTORE PERÚ S.A.C. — SOPORTE TÉCNICO
            </h1>
            <p className="text-[11px] text-slate-600">RUC: 20601234567 | Av. Wilson 1234, Lima</p>
            <p className="text-[11px] text-slate-600">WhatsApp Taller: 999 111 222</p>
            <div className="mt-2 inline-block rounded border border-slate-800 px-2 py-0.5 font-bold">
              ORDEN DE SERVICIO: {orden.codigoOrden}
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
              <span className="font-semibold">Estado:</span> {orden.estadoActual} (Prioridad:{' '}
              {orden.prioridad})
            </p>
            <p>
              <span className="font-semibold">Técnico:</span> {orden.tecnicoAsignadoNombre}
            </p>
          </div>
        </section>

        {/* Detalle del Equipo */}
        <section className="mt-2.5 border-b border-dashed border-slate-300 pb-2.5">
          <p className="font-bold uppercase">Equipo Recibido</p>
          <p>
            {orden.equipo.tipoEquipo} {orden.equipo.marca} — Modelo: {orden.equipo.modelo}
          </p>
          <p>
            S/N: {orden.equipo.numeroSerie ?? 'NO REGISTRA'} | Color:{' '}
            {orden.equipo.color ?? 'N/E'} | Garantía Tienda: {orden.esGarantiaTienda ? 'SÍ' : 'NO'}
          </p>
          <p>
            <span className="font-semibold">Accesorios:</span>{' '}
            {orden.accesoriosEntregados || 'Ninguno'}
          </p>
          <p className="mt-1">
            <span className="font-semibold">Falla Reportada:</span> {orden.fallaReportada}
          </p>
          {orden.diagnosticoTecnico && (
            <p>
              <span className="font-semibold">Diagnóstico Inicial:</span>{' '}
              {orden.diagnosticoTecnico}
            </p>
          )}
        </section>

        {/* Checklist Físico Resumido */}
        {orden.checklist.length > 0 && (
          <section className="mt-2.5 border-b border-dashed border-slate-300 pb-2.5">
            <p className="mb-1 font-bold uppercase">Estado Físico de Recepción</p>
            <ul className="space-y-0.5">
              {orden.checklist.map((item) => (
                <li key={item.itemChecklistId} className="flex justify-between gap-2">
                  <span>• {item.descripcion}</span>
                  <span className="shrink-0 font-semibold">
                    [{item.estadoItem}]
                    {item.observacion ? ` ${item.observacion}` : ''}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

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
            <div className="mt-1.5 space-y-0.5 text-right">
              <p>Op. Gravada: S/ {orden.totales.subTotalGravado.toFixed(2)}</p>
              <p>IGV (18%): S/ {orden.totales.igv18.toFixed(2)}</p>
              <p className="text-xs font-bold">TOTAL: S/ {orden.totales.totalConIgv.toFixed(2)}</p>
            </div>
          </section>
        )}

        {/* Cláusulas de Garantía y Abandono */}
        <section className="mt-2.5 text-[10px] leading-tight text-slate-700">
          <p className="font-bold uppercase">Condiciones del Servicio y Garantía</p>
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
