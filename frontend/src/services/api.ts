import { limpiarSesion, obtenerSesion } from '../auth/storage';
import type { CrearUsuarioPayload, LoginResponse, UsuarioAdminDto } from '../types/auth';
import type {
  CatalogosAdmin,
  CatalogosRecepcion,
  ClienteDocumentoDto,
  ConceptoAdmin,
  OrdenServicioDto,
  OrdenServicioResumen,
  SeguimientoOrden,
} from '../types/ordenServicio';
import type { OrdenServicioFormValues } from '../schemas/ordenServicioSchema';

const API_BASE = import.meta.env.VITE_API_URL ?? '/api';

async function parseErrorMessage(response: Response): Promise<string> {
  try {
    const body = await response.json();
    if (body?.detail) return body.detail;
    if (body?.title) return body.title;
    if (body?.errors) {
      const firstKey = Object.keys(body.errors)[0];
      if (firstKey) return `${firstKey}: ${body.errors[firstKey][0]}`;
    }
  } catch {
    // Fallback sin JSON
  }
  return `Error HTTP ${response.status}`;
}

async function peticion<T>(ruta: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  const sesion = obtenerSesion();
  if (sesion) {
    headers.set('Authorization', `Bearer ${sesion.token}`);
  }

  const res = await fetch(`${API_BASE}${ruta}`, { ...init, headers });

  if (res.status === 401) {
    limpiarSesion();
    window.location.reload();
    throw new Error('Su sesión expiró. Vuelva a iniciar sesión.');
  }

  if (!res.ok) {
    throw new Error(await parseErrorMessage(res));
  }

  if (res.status === 204) {
    return undefined as T;
  }

  return (await res.json()) as T;
}

function jsonInit(method: string, body: unknown): RequestInit {
  return {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  };
}

// ---------------------------------------------------------------- Autenticación

export async function loginApi(nombreUsuario: string, password: string): Promise<LoginResponse> {
  const res = await fetch(`${API_BASE}/auth/login`, jsonInit('POST', { nombreUsuario, password }));
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res));
  }
  return res.json();
}

// ------------------------------------------------------------------- Clientes

export async function consultarClientePorDocumento(numero: string): Promise<ClienteDocumentoDto> {
  return peticion(`/clientes/documento/${encodeURIComponent(numero.trim())}`);
}

// ------------------------------------------------------------------- Órdenes

export async function obtenerCatalogosRecepcion(): Promise<CatalogosRecepcion> {
  return peticion('/ordenes-servicio/catalogos');
}

export async function emitirOrdenServicio(payload: OrdenServicioFormValues): Promise<OrdenServicioDto> {
  return peticion('/ordenes-servicio', jsonInit('POST', {
    ...payload,
    fechaEstimadaEntrega: payload.fechaEstimadaEntrega || null,
  }));
}

export async function listarOrdenes(filtros: {
  estado?: string;
  prioridad?: string;
  buscar?: string;
}): Promise<OrdenServicioResumen[]> {
  const params = new URLSearchParams();
  if (filtros.estado) params.set('estado', filtros.estado);
  if (filtros.prioridad) params.set('prioridad', filtros.prioridad);
  if (filtros.buscar?.trim()) params.set('buscar', filtros.buscar.trim());
  const query = params.toString();
  return peticion(`/ordenes-servicio${query ? `?${query}` : ''}`);
}

export async function obtenerOrdenDetalle(codigoOrId: string): Promise<OrdenServicioDto> {
  return peticion(`/ordenes-servicio/${encodeURIComponent(codigoOrId)}`);
}

export async function cambiarEstadoOrden(
  ordenServicioId: number,
  estadoNuevo: string,
  comentario?: string
): Promise<OrdenServicioDto> {
  return peticion(
    `/ordenes-servicio/${ordenServicioId}/estado`,
    jsonInit('PATCH', { estadoNuevo, comentario: comentario || null })
  );
}

export interface ActualizarOrdenPayload {
  detallesAgregar?: Array<{
    conceptoId: number;
    cantidad: number;
    precioUnitario: number;
    descuento?: number;
    notaDetalle?: string | null;
  }> | null;
  diagnosticos?: Array<{
    ordenServicioEquipoId: number;
    diagnosticoTecnico: string | null;
  }> | null;
  prioridad?: string | null;
  fechaEstimadaEntrega?: string | null;
}

/** Ajustes posteriores a la emisión: presupuesto, prioridad, plazo y diagnósticos. */
export async function actualizarOrden(
  ordenServicioId: number,
  payload: ActualizarOrdenPayload
): Promise<OrdenServicioDto> {
  return peticion(`/ordenes-servicio/${ordenServicioId}`, jsonInit('PATCH', payload));
}

// ------------------------------------------------------------------- Usuarios

export async function listarUsuarios(): Promise<UsuarioAdminDto[]> {
  return peticion('/usuarios');
}

export async function crearUsuario(payload: CrearUsuarioPayload): Promise<UsuarioAdminDto> {
  return peticion('/usuarios', jsonInit('POST', payload));
}

export async function cambiarActivoUsuario(usuarioId: number, activo: boolean): Promise<void> {
  return peticion(`/usuarios/${usuarioId}/activo`, jsonInit('PATCH', { activo }));
}

export async function resetearPasswordUsuario(usuarioId: number, nuevaPassword: string): Promise<void> {
  return peticion(`/usuarios/${usuarioId}/password`, jsonInit('PATCH', { nuevaPassword }));
}

// ------------------------------------------------------------------ Catálogos

export async function obtenerCatalogosAdmin(): Promise<CatalogosAdmin> {
  return peticion('/catalogos');
}
export async function crearTipoEquipo(nombre: string): Promise<{ id: number; nombre: string }> {
  return peticion('/catalogos/tipos-equipo', jsonInit('POST', { nombre }));
}

export async function crearMarca(nombre: string): Promise<{ id: number; nombre: string }> {
  return peticion('/catalogos/marcas', jsonInit('POST', { nombre }));
}

export async function crearConcepto(payload: {
  tipoConcepto: 'SERVICIO' | 'REPUESTO';
  codigo: string;
  descripcion: string;
  precioBase: number;
}): Promise<ConceptoAdmin> {
  return peticion('/catalogos/conceptos', jsonInit('POST', payload));
}

export async function cambiarActivoConcepto(conceptoId: number, activo: boolean): Promise<void> {
  return peticion(`/catalogos/conceptos/${conceptoId}/activo`, jsonInit('PATCH', { activo }));
}

// ---------------------------------------------------------------- Seguimiento

/**
 * Consulta pública sin sesión: el token viaja en la URL del QR.
 * No usa `peticion` para no forzar el cierre de sesión si el token expiró.
 */
export async function obtenerSeguimientoPublico(
  codigo: string,
  token: string
): Promise<SeguimientoOrden> {
  const params = new URLSearchParams({ t: token });
  const res = await fetch(
    `${API_BASE}/seguimiento/${encodeURIComponent(codigo)}?${params.toString()}`
  );

  if (!res.ok) {
    throw new Error(
      res.status === 404
        ? 'No encontramos esta orden. Verifique que el enlace o el QR sean los correctos.'
        : await parseErrorMessage(res)
    );
  }

  return (await res.json()) as SeguimientoOrden;
}
