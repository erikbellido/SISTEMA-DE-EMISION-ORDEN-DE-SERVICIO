export type TipoDocumento = 'DNI' | 'RUC';
export type PrioridadOrden = 'BAJA' | 'NORMAL' | 'ALTA' | 'URGENTE';
export type TipoIntervencionOrden =
  | 'DIAGNOSTICO'
  | 'MANTENIMIENTO'
  | 'REPARACION'
  | 'REPOTENCIACION';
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

export interface EquipoDetalleOrden {
  ordenServicioEquipoId: number;
  equipoClienteId: number;
  tipoEquipo: string;
  marca: string;
  modelo: string;
  numeroSerie: string | null;
  color: string | null;
  fallaReportada: string;
  diagnosticoTecnico: string | null;
  accesoriosEntregados: string | null;
  claveAccesoEquipo: string | null;
  esGarantiaTienda: boolean;
  checklist: Array<{
    itemChecklistId: number;
    descripcion: string;
    estadoItem: EstadoChecklistItem;
    observacion: string | null;
  }>;
}

export interface OrdenServicioDto {
  ordenServicioId: number;
  codigoOrden: string;
  tokenSeguimiento: string | null;
  estadoActual: string;
  prioridad: PrioridadOrden;
  tipoIntervencion: TipoIntervencionOrden;
  fechaIngreso: string;
  fechaEstimadaEntrega: string | null;
  fechaEntregaReal: string | null;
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
  equipos: EquipoDetalleOrden[];
  receptorNombre: string;
  tecnicoAsignadoNombre: string;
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

export interface OrdenServicioResumen {
  ordenServicioId: number;
  codigoOrden: string;
  estadoActual: string;
  prioridad: PrioridadOrden;
  fechaIngreso: string;
  fechaEstimadaEntrega: string | null;
  clienteNombre: string;
  clienteTipoDocumento: TipoDocumento;
  clienteNumeroDocumento: string;
  equipoDescripcion: string;
  tecnicoNombre: string;
  totalConIgv: number;
  esGarantiaTienda: boolean;
  usuarioAsignadoId: number;
  usuarioReceptorId: number;
  equiposCantidad: number;
}

export interface ConceptoAdmin {
  conceptoId: number;
  tipoConcepto: 'SERVICIO' | 'REPUESTO';
  codigo: string;
  descripcion: string;
  precioBase: number;
  activo: boolean;
}

export interface CatalogosAdmin {
  tiposEquipo: CatalogoItemSimple[];
  marcas: CatalogoItemSimple[];
  conceptos: ConceptoAdmin[];
}

// ---------------------------------------------------------------- Seguimiento

export interface SeguimientoEstado {
  estado: string;
  fecha: string;
}

export interface SeguimientoOrden {
  codigoOrden: string;
  estadoActual: string;
  tipoIntervencion: string;
  fechaIngreso: string;
  fechaEstimadaEntrega: string | null;
  fechaEntregaReal: string | null;
  clienteNombre: string;
  equipos: string[];
  esGarantiaTienda: boolean;
  historial: SeguimientoEstado[];
}
