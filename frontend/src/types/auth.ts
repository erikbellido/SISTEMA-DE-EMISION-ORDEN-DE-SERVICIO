export interface UsuarioSesion {
  usuarioId: number;
  nombreUsuario: string;
  nombreCompleto: string;
  rolCodigo: string;
  especialidad: string | null;
}

export interface LoginResponse {
  token: string;
  expiraEn: string;
  usuario: UsuarioSesion;
}

export interface UsuarioAdminDto {
  usuarioId: number;
  nombreUsuario: string;
  nombreCompleto: string;
  tipoDocumento: 'DNI' | 'RUC';
  numeroDocumento: string;
  telefono: string | null;
  correo: string | null;
  rolCodigo: string;
  rolNombre: string;
  especialidad: string | null;
  activo: boolean;
  fechaCreacion: string;
  ultimoAcceso: string | null;
}

export interface CrearUsuarioPayload {
  tipoDocumento: 'DNI' | 'RUC';
  numeroDocumento: string;
  nombres: string;
  apellidoPaterno?: string;
  apellidoMaterno?: string;
  telefono?: string;
  correo?: string;
  nombreUsuario: string;
  password: string;
  especialidad?: string;
  rolCodigo: 'TECNICO' | 'JEFE_SOPORTE';
}
