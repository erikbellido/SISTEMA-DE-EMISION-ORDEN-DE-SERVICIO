import {
  Boxes,
  Cpu,
  Laptop,
  Monitor,
  MonitorSmartphone,
  PcCase,
  Printer,
  type LucideIcon,
} from 'lucide-react';

/** Deriva el tipo de equipo a partir de la descripción concatenada del backend. */
export function tipoEquipoDesdeDescripcion(descripcion: string): string {
  const texto = descripcion.trim().toLowerCase();
  if (texto.startsWith('laptop')) return 'Laptop';
  if (texto.startsWith('impresora')) return 'Impresora';
  if (texto.startsWith('monitor')) return 'Monitor';
  if (texto.startsWith('all-in-one') || texto.startsWith('all in one')) return 'All-in-One';
  if (texto.startsWith('pc de escritorio')) return 'PC de Escritorio';
  if (texto.startsWith('componente')) return 'Componente';
  return 'Equipo';
}

export const ICONO_EQUIPO: Record<string, LucideIcon> = {
  Laptop,
  Impresora: Printer,
  Monitor,
  'All-in-One': MonitorSmartphone,
  'PC de Escritorio': PcCase,
  Componente: Cpu,
  Equipo: Boxes,
};

export const COLOR_EQUIPO: Record<string, string> = {
  Laptop: 'bg-sky-50 text-sky-700',
  Impresora: 'bg-violet-50 text-violet-700',
  Monitor: 'bg-cyan-50 text-cyan-700',
  'All-in-One': 'bg-amber-50 text-amber-700',
  'PC de Escritorio': 'bg-indigo-50 text-indigo-700',
  Componente: 'bg-slate-100 text-slate-600',
  Equipo: 'bg-brand-50 text-brand-700',
};

export function iniciales(nombre: string): string {
  return nombre
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((parte) => parte.charAt(0).toUpperCase())
    .join('');
}

export function nombreCorto(nombre: string): string {
  const partes = nombre.trim().split(/\s+/);
  return partes.slice(0, 2).join(' ');
}
