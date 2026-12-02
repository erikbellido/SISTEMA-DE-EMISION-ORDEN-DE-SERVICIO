export type TipoDocumento = 'DNI' | 'RUC';
export type PrioridadOrden = 'BAJA' | 'NORMAL' | 'ALTA' | 'URGENTE';
export type EstadoChecklistItem = 'OK' | 'DANADO' | 'FALTANTE' | 'NO_APLICA';

export interface ClienteDocumentoDto {
  clienteId: number | null;
  personaId: number | null;
  tipoDocumento: TipoDocumento;
  numeroDocumento: string;
  nombres: string;
  apellidoPaterno: string | null;
  apellidoMaterno: string | null;
  nombreCompleto: string;
  direccionFiscal: string | null;
  telefono: string | null;
  correo: string | null;
  origenDatos: 'RENIEC' | 'SUNAT' | 'MANUAL';
  desdeCacheLocal: boolean;
}

export interface CatalogoItemSimple {
  id: number;
  nombre: string;
}

export interface ConceptoCatalogo {
  conceptoId: number;
  tipoConcepto: 'SERVICIO' | 'REPUESTO';
  codigo: string;
  descripcion: string;
  precioBase: number;
}

export interface TecnicoResumen {
  usuarioId: number;
  nombreCompleto: string;
  especialidad: string | null;
  rolCodigo: string;
}

export interface CatalogosRecepcion {
  tiposEquipo: CatalogoItemSimple[];
  marcas: CatalogoItemSimple[];
  itemsChecklist: CatalogoItemSimple[];
  conceptos: ConceptoCatalogo[];
  tecnicos: TecnicoResumen[];
}

export interface OrdenServicioDto {
  ordenServicioId: number;
  codigoOrden: string;
  estadoActual: string;
  prioridad: PrioridadOrden;
  fechaIngreso: string;
  fechaEstimadaEntrega: string | null;
  esGarantiaTienda: boolean;
  fallaReportada: string;
  diagnosticoTecnico: string | null;
  accesoriosEntregados: string | null;
  claveAccesoEquipo: string | null;
  cliente: {
    clienteId: number;
    tipoDocumento: TipoDocumento;
    numeroDocumento: string;
    nombreCompleto: string;
    direccionFiscal: string | null;
    telefono: string | null;
    correo: string | null;
  };
  equipo: {
    equipoClienteId: number;
    tipoEquipo: string;
    marca: string;
    modelo: string;
    numeroSerie: string | null;
    color: string | null;
  };
  receptorNombre: string;
  tecnicoAsignadoNombre: string;
  checklist: Array<{
    itemChecklistId: number;
    descripcion: string;
    estadoItem: EstadoChecklistItem;
    observacion: string | null;
  }>;
  detalles: Array<{
    detalleId: number;
    conceptoId: number;
    codigoConcepto: string;
    tipoConcepto: string;
    descripcion: string;
    cantidad: number;
    precioUnitario: number;
    descuento: number;
    subtotalLinea: number;
    notaDetalle: string | null;
  }>;
  historial: Array<{
    historialId: number;
    estadoAnterior: string | null;
    estadoNuevo: string;
    usuarioNombre: string;
    comentario: string | null;
    fechaCambio: string;
  }>;
  totales: {
    moneda: string;
    subTotalGravado: number;
    igv18: number;
    totalConIgv: number;
  };
}
