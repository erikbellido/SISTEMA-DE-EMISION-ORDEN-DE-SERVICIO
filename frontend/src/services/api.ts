import type {
  CatalogosRecepcion,
  ClienteDocumentoDto,
  OrdenServicioDto,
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

export async function consultarClientePorDocumento(numero: string): Promise<ClienteDocumentoDto> {
  const res = await fetch(`${API_BASE}/clientes/documento/${encodeURIComponent(numero.trim())}`);
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res));
  }
  return res.json();
}

export async function obtenerCatalogosRecepcion(): Promise<CatalogosRecepcion> {
  const res = await fetch(`${API_BASE}/ordenes-servicio/catalogos`);
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res));
  }
  return res.json();
}

export async function emitirOrdenServicio(payload: OrdenServicioFormValues): Promise<OrdenServicioDto> {
  const res = await fetch(`${API_BASE}/ordenes-servicio`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ...payload,
      fechaEstimadaEntrega: payload.fechaEstimadaEntrega || null,
    }),
  });

  if (!res.ok) {
    throw new Error(await parseErrorMessage(res));
  }
  return res.json();
}
