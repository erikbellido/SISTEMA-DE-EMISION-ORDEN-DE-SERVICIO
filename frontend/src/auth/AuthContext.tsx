import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { loginApi } from '../services/api';
import type { LoginResponse } from '../types/auth';
import { guardarSesion, limpiarSesion, obtenerSesion } from './storage';

interface AuthContextValue {
  sesion: LoginResponse | null;
  esJefe: boolean;
  iniciarSesion: (nombreUsuario: string, password: string) => Promise<void>;
  cerrarSesion: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [sesion, setSesion] = useState<LoginResponse | null>(() => obtenerSesion());

  const value = useMemo<AuthContextValue>(
    () => ({
      sesion,
      esJefe: sesion?.usuario.rolCodigo === 'JEFE_SOPORTE',
      async iniciarSesion(nombreUsuario: string, password: string) {
        const data = await loginApi(nombreUsuario, password);
        guardarSesion(data);
        setSesion(data);
      },
      cerrarSesion() {
        limpiarSesion();
        setSesion(null);
      },
    }),
    [sesion]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth debe usarse dentro de AuthProvider.');
  }
  return ctx;
}
