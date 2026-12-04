import type { LoginResponse } from '../types/auth';

const CLAVE_SESION = 'multiventas.sesion';

export function obtenerSesion(): LoginResponse | null {
  try {
    const raw = localStorage.getItem(CLAVE_SESION);
    return raw ? (JSON.parse(raw) as LoginResponse) : null;
  } catch {
    return null;
  }
}

export function guardarSesion(sesion: LoginResponse): void {
  localStorage.setItem(CLAVE_SESION, JSON.stringify(sesion));
}

export function limpiarSesion(): void {
  localStorage.removeItem(CLAVE_SESION);
}
