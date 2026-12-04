export const ESTADOS_ORDEN = [
  'RECIBIDO',
  'EN_DIAGNOSTICO',
  'ESPERANDO_APROBACION',
  'EN_REPARACION',
  'LISTO_PARA_ENTREGA',
  'ENTREGADO',
  'ANULADO',
] as const;

export type EstadoOrden = (typeof ESTADOS_ORDEN)[number];

export const ETIQUETAS_ESTADO: Record<string, string> = {
  RECIBIDO: 'Recibido',
  EN_DIAGNOSTICO: 'En diagnóstico',
  ESPERANDO_APROBACION: 'Esperando aprobación',
  EN_REPARACION: 'En reparación',
  LISTO_PARA_ENTREGA: 'Listo para entrega',
  ENTREGADO: 'Entregado',
  ANULADO: 'Anulado',
};

export const TRANSICIONES: Record<string, EstadoOrden[]> = {
  RECIBIDO: ['EN_DIAGNOSTICO', 'EN_REPARACION', 'LISTO_PARA_ENTREGA', 'ANULADO'],
  EN_DIAGNOSTICO: ['ESPERANDO_APROBACION', 'EN_REPARACION', 'LISTO_PARA_ENTREGA', 'ANULADO'],
  ESPERANDO_APROBACION: ['EN_REPARACION', 'LISTO_PARA_ENTREGA', 'ANULADO'],
  EN_REPARACION: ['LISTO_PARA_ENTREGA', 'ESPERANDO_APROBACION', 'ANULADO'],
  LISTO_PARA_ENTREGA: ['ENTREGADO', 'EN_REPARACION'],
  ENTREGADO: [],
  ANULADO: [],
};

export const CLASES_ESTADO: Record<string, string> = {
  RECIBIDO: 'bg-slate-100 text-slate-700 ring-slate-200',
  EN_DIAGNOSTICO: 'bg-blue-50 text-blue-700 ring-blue-200',
  ESPERANDO_APROBACION: 'bg-amber-50 text-amber-800 ring-amber-200',
  EN_REPARACION: 'bg-indigo-50 text-indigo-700 ring-indigo-200',
  LISTO_PARA_ENTREGA: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  ENTREGADO: 'bg-green-100 text-green-800 ring-green-300',
  ANULADO: 'bg-red-50 text-red-700 ring-red-200',
};

export const CLASES_PRIORIDAD: Record<string, string> = {
  BAJA: 'text-slate-600',
  NORMAL: 'text-slate-800',
  ALTA: 'text-amber-700',
  URGENTE: 'text-red-700 font-semibold',
};

/** Chip compacto de prioridad (fondo + anillo). */
export const CHIP_PRIORIDAD: Record<string, string> = {
  BAJA: 'bg-slate-100 text-slate-600 ring-slate-200',
  NORMAL: 'bg-brand-50 text-brand-700 ring-brand-200',
  ALTA: 'bg-amber-50 text-amber-800 ring-amber-200',
  URGENTE: 'bg-red-50 text-red-700 ring-red-200',
};

/** Orden de urgencia para ordenar las tarjetas del tablero. */
export const PESO_PRIORIDAD: Record<string, number> = {
  URGENTE: 0,
  ALTA: 1,
  NORMAL: 2,
  BAJA: 3,
};

/** Borde izquierdo de fila/tarjeta según el estado. */
export const BORDER_ESTADO: Record<string, string> = {
  RECIBIDO: 'border-l-slate-300',
  EN_DIAGNOSTICO: 'border-l-blue-400',
  ESPERANDO_APROBACION: 'border-l-amber-400',
  EN_REPARACION: 'border-l-indigo-400',
  LISTO_PARA_ENTREGA: 'border-l-emerald-400',
  ENTREGADO: 'border-l-green-500',
  ANULADO: 'border-l-red-400',
};

/** Punto de color para columnas del tablero. */
export const PUNTO_ESTADO: Record<string, string> = {
  RECIBIDO: 'bg-slate-400',
  EN_DIAGNOSTICO: 'bg-blue-500',
  ESPERANDO_APROBACION: 'bg-amber-500',
  EN_REPARACION: 'bg-indigo-500',
  LISTO_PARA_ENTREGA: 'bg-emerald-500',
  ENTREGADO: 'bg-green-600',
  ANULADO: 'bg-red-500',
};

/** Siguiente paso natural del flujo principal (para el botón "Avanzar"). */
export const SIGUIENTE_ESTADO: Record<string, EstadoOrden | undefined> = {
  RECIBIDO: 'EN_DIAGNOSTICO',
  EN_DIAGNOSTICO: 'EN_REPARACION',
  ESPERANDO_APROBACION: 'EN_REPARACION',
  EN_REPARACION: 'LISTO_PARA_ENTREGA',
  LISTO_PARA_ENTREGA: 'ENTREGADO',
};
