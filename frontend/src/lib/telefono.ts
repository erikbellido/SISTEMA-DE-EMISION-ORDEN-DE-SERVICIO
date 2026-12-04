/** Celular peruano: exactamente 9 dígitos y empieza con 9 (ej. 987654321). */
export const TELEFONO_CELULAR_PATRON = /^9\d{8}$/;

export const TELEFONO_CELULAR_MENSAJE =
  'Ingrese un celular de 9 dígitos que empiece con 9 (ej. 987654321).';

/**
 * Normaliza un teléfono recibido de RENIEC/SUNAT, pegado desde WhatsApp o escrito a mano:
 * quita espacios/guiones, descarta el prefijo país 51 y conserva los primeros 9 dígitos.
 */
export function normalizarTelefono(valor: string | null | undefined): string {
  if (!valor) return '';
  let digitos = valor.replace(/\D/g, '');
  if (digitos.length > 9 && digitos.startsWith('51')) {
    digitos = digitos.slice(2);
  }
  return digitos.slice(0, 9);
}

export function esCelularPeruano(valor: string | null | undefined): boolean {
  return !!valor && TELEFONO_CELULAR_PATRON.test(valor.trim());
}
