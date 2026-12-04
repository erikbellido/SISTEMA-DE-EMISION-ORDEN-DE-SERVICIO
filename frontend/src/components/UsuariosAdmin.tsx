import { useEffect, useState, type FormEvent } from 'react';
import { KeyRound, Loader2, Power, UserPlus, X } from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import {
  cambiarActivoUsuario,
  crearUsuario,
  listarUsuarios,
  resetearPasswordUsuario,
} from '../services/api';
import type { CrearUsuarioPayload, UsuarioAdminDto } from '../types/auth';
import { esCelularPeruano, normalizarTelefono } from '../lib/telefono';
import { useToast } from './Toasts';

const FORMULARIO_INICIAL = {
  numeroDocumento: '',
  nombres: '',
  apellidoPaterno: '',
  apellidoMaterno: '',
  telefono: '',
  correo: '',
  nombreUsuario: '',
  password: '',
  especialidad: '',
  rolCodigo: 'TECNICO' as 'TECNICO' | 'JEFE_SOPORTE',
};

export function UsuariosAdmin() {
  const { sesion } = useAuth();
  const { mostrarToast } = useToast();
  const [usuarios, setUsuarios] = useState<UsuarioAdminDto[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState(FORMULARIO_INICIAL);
  const [guardando, setGuardando] = useState(false);
  const [ocupadoId, setOcupadoId] = useState<number | null>(null);
  const [resetTarget, setResetTarget] = useState<UsuarioAdminDto | null>(null);
  const [nuevaClave, setNuevaClave] = useState('');
  const [confirmarClave, setConfirmarClave] = useState('');
  const [mostrarClaves, setMostrarClaves] = useState(false);
  const [errorReset, setErrorReset] = useState<string | null>(null);
  const [reseteando, setReseteando] = useState(false);

  async function cargarUsuarios() {
    setCargando(true);
    try {
      setUsuarios(await listarUsuarios());
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudieron cargar los usuarios.');
    } finally {
      setCargando(false);
    }
  }

  useEffect(() => {
    void cargarUsuarios();
  }, []);

  useEffect(() => {
    if (!resetTarget) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !reseteando) cerrarReset();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [resetTarget, reseteando]);

  function actualizar<K extends keyof typeof FORMULARIO_INICIAL>(
    campo: K,
    valor: (typeof FORMULARIO_INICIAL)[K]
  ) {
    setForm((prev) => ({ ...prev, [campo]: valor }));
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    if (form.telefono && !esCelularPeruano(form.telefono)) {
      setError('El teléfono debe ser un celular de 9 dígitos que empiece con 9.');
      return;
    }

    setGuardando(true);

    const payload: CrearUsuarioPayload = {
      tipoDocumento: 'DNI',
      numeroDocumento: form.numeroDocumento.trim(),
      nombres: form.nombres.trim(),
      apellidoPaterno: form.apellidoPaterno.trim() || undefined,
      apellidoMaterno: form.apellidoMaterno.trim() || undefined,
      telefono: form.telefono.trim() || undefined,
      correo: form.correo.trim() || undefined,
      nombreUsuario: form.nombreUsuario.trim(),
      password: form.password,
      especialidad: form.especialidad.trim() || undefined,
      rolCodigo: form.rolCodigo,
    };

    try {
      const creado = await crearUsuario(payload);
      mostrarToast(`Usuario "${creado.nombreUsuario}" creado correctamente.`);
      setForm(FORMULARIO_INICIAL);
      await cargarUsuarios();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo crear el usuario.');
    } finally {
      setGuardando(false);
    }
  }

  async function alternarActivo(usuario: UsuarioAdminDto) {
    setOcupadoId(usuario.usuarioId);
    setError(null);
    try {
      await cambiarActivoUsuario(usuario.usuarioId, !usuario.activo);
      mostrarToast(
        `Usuario "${usuario.nombreUsuario}" ${usuario.activo ? 'desactivado' : 'activado'}.`
      );
      await cargarUsuarios();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cambiar el estado del usuario.');
    } finally {
      setOcupadoId(null);
    }
  }

  function abrirReset(usuario: UsuarioAdminDto) {
    setResetTarget(usuario);
    setNuevaClave('');
    setConfirmarClave('');
    setMostrarClaves(false);
    setErrorReset(null);
    setError(null);
  }

  function cerrarReset() {
    setResetTarget(null);
    setNuevaClave('');
    setConfirmarClave('');
    setErrorReset(null);
  }

  async function confirmarReset(event: FormEvent) {
    event.preventDefault();
    if (!resetTarget) return;
    if (nuevaClave.length < 8) {
      setErrorReset('La contraseña debe tener al menos 8 caracteres.');
      return;
    }
    if (nuevaClave !== confirmarClave) {
      setErrorReset('Las contraseñas no coinciden.');
      return;
    }

    setReseteando(true);
    setErrorReset(null);
    try {
      await resetearPasswordUsuario(resetTarget.usuarioId, nuevaClave);
      mostrarToast(`Contraseña de "${resetTarget.nombreUsuario}" restablecida.`);
      cerrarReset();
    } catch (err) {
      setErrorReset(err instanceof Error ? err.message : 'No se pudo restablecer la contraseña.');
    } finally {
      setReseteando(false);
    }
  }

  return (
    <div className="space-y-5">
      <header className="flex items-center gap-3">
        <div className="icon-badge">
          <UserPlus className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900">Usuarios del Taller</h2>
          <p className="text-sm text-slate-500">
            Cree nuevos técnicos, desactive accesos o restablezca contraseñas.
          </p>
        </div>
      </header>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>
      )}

      {/* Alta de usuario */}
      <section className="card p-5 sm:p-6">
        <div className="section-head">
          <div className="flex items-center gap-3">
            <div className="icon-badge">
              <UserPlus className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">Nuevo usuario</h3>
              <p className="text-xs text-slate-500">Registre al técnico con su DNI y credenciales de acceso.</p>
            </div>
          </div>
        </div>

        <form onSubmit={onSubmit} className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="md:col-span-3">
            <label className="field-label">Número de DNI</label>
            <input
              value={form.numeroDocumento}
              onChange={(e) => actualizar('numeroDocumento', e.target.value.replace(/\D/g, ''))}
              maxLength={8}
              inputMode="numeric"
              required
              className="field-input"
            />
          </div>

          <div className="md:col-span-5">
            <label className="field-label">Nombres</label>
            <input
              value={form.nombres}
              onChange={(e) => actualizar('nombres', e.target.value)}
              required
              className="field-input"
            />
          </div>

          <div className="md:col-span-4">
            <label className="field-label">Especialidad</label>
            <input
              value={form.especialidad}
              onChange={(e) => actualizar('especialidad', e.target.value)}
              placeholder="Laptops, impresoras..."
              className="field-input"
            />
          </div>

          <div className="md:col-span-3">
            <label className="field-label">Apellido paterno</label>
            <input
              value={form.apellidoPaterno}
              onChange={(e) => actualizar('apellidoPaterno', e.target.value)}
              required
              className="field-input"
            />
          </div>

          <div className="md:col-span-3">
            <label className="field-label">Apellido materno</label>
            <input
              value={form.apellidoMaterno}
              onChange={(e) => actualizar('apellidoMaterno', e.target.value)}
              className="field-input"
            />
          </div>

          <div className="md:col-span-3">
            <label className="field-label">Teléfono</label>
            <input
              value={form.telefono}
              onChange={(e) => actualizar('telefono', normalizarTelefono(e.target.value))}
              inputMode="numeric"
              autoComplete="tel"
              title="Celular de 9 dígitos que empiece con 9 (Perú)"
              placeholder="987654321"
              className="field-input"
            />
            <p className="mt-1 text-[11px] text-slate-400">Opcional · celular de 9 dígitos.</p>
          </div>

          <div className="md:col-span-3">
            <label className="field-label">Correo</label>
            <input
              type="email"
              value={form.correo}
              onChange={(e) => actualizar('correo', e.target.value)}
              className="field-input"
            />
          </div>

          <div className="md:col-span-4">
            <label className="field-label">Usuario</label>
            <input
              value={form.nombreUsuario}
              onChange={(e) => actualizar('nombreUsuario', e.target.value)}
              required
              minLength={3}
              maxLength={50}
              placeholder="Ej. jperez"
              className="field-input"
            />
          </div>

          <div className="md:col-span-4">
            <label className="field-label">Contraseña (mín. 8)</label>
            <input
              type="password"
              value={form.password}
              onChange={(e) => actualizar('password', e.target.value)}
              required
              minLength={8}
              autoComplete="new-password"
              className="field-input"
            />
          </div>

          <div className="md:col-span-4">
            <label className="field-label">Rol</label>
            <select
              value={form.rolCodigo}
              onChange={(e) => actualizar('rolCodigo', e.target.value as 'TECNICO' | 'JEFE_SOPORTE')}
              className="field-input"
            >
              <option value="TECNICO">Técnico</option>
              <option value="JEFE_SOPORTE">Jefe de Soporte</option>
            </select>
          </div>

          <div className="flex items-end md:col-span-12">
            <button
              type="submit"
              disabled={guardando}
              className="btn-primary"
            >
              {guardando && <Loader2 className="h-4 w-4 animate-spin" />}
              Crear usuario
            </button>
          </div>
        </form>
      </section>

      {/* Listado */}
      <section className="card overflow-x-auto">
        {cargando ? (
          <div className="flex items-center justify-center gap-2 p-10 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" /> Cargando usuarios...
          </div>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50/80">
              <tr>
                <th className="table-th">Usuario</th>
                <th className="table-th">Documento</th>
                <th className="table-th">Rol</th>
                <th className="table-th">Especialidad</th>
                <th className="table-th">Estado</th>
                <th className="table-th">Último acceso</th>
                <th className="table-th text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {usuarios.map((u) => {
                const soyYo = u.usuarioId === sesion?.usuario.usuarioId;
                const ocupado = ocupadoId === u.usuarioId;
                return (
                  <tr key={u.usuarioId} className="transition hover:bg-brand-50/40">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">
                        {u.nombreCompleto} {soyYo && <span className="text-xs text-brand-700">(usted)</span>}
                      </p>
                      <p className="text-xs text-slate-500">@{u.nombreUsuario}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {u.tipoDocumento} {u.numeroDocumento}
                    </td>
                    <td className="px-4 py-3 text-slate-700">{u.rolNombre}</td>
                    <td className="px-4 py-3 text-slate-600">{u.especialidad ?? '—'}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ${
                          u.activo
                            ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                            : 'bg-slate-100 text-slate-500 ring-slate-200'
                        }`}
                      >
                        {u.activo ? 'Activo' : 'Inactivo'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {u.ultimoAcceso
                        ? new Date(u.ultimoAcceso).toLocaleString('es-PE', {
                            dateStyle: 'short',
                            timeStyle: 'short',
                          })
                        : 'Nunca'}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => abrirReset(u)}
                          disabled={ocupado}
                          title="Restablecer contraseña"
                          className="btn-outline px-2.5 py-1.5 text-xs"
                        >
                          <KeyRound className="h-3.5 w-3.5" /> Clave
                        </button>
                        <button
                          type="button"
                          onClick={() => void alternarActivo(u)}
                          disabled={ocupado || soyYo}
                          title={soyYo ? 'No puede desactivar su propio usuario' : undefined}
                          className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-medium disabled:opacity-40 ${
                            u.activo
                              ? 'border-red-200 text-red-700 hover:bg-red-50'
                              : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                          }`}
                        >
                          {ocupado ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Power className="h-3.5 w-3.5" />
                          )}
                          {u.activo ? 'Desactivar' : 'Activar'}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>

      {/* Modal de restablecimiento de contraseña */}
      {resetTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-brand-950/60 p-4 backdrop-blur-sm"
          onMouseDown={() => {
            if (!reseteando) cerrarReset();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="reset-title"
            className="card w-full max-w-md p-6"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="icon-badge h-10 w-10 rounded-xl">
                  <KeyRound className="h-5 w-5" />
                </div>
                <div>
                  <h3 id="reset-title" className="text-base font-bold text-slate-900">
                    Restablecer contraseña
                  </h3>
                  <p className="text-xs text-slate-500">
                    {resetTarget.nombreCompleto} · @{resetTarget.nombreUsuario}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={cerrarReset}
                disabled={reseteando}
                title="Cerrar"
                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 disabled:opacity-50"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={(e) => void confirmarReset(e)} className="space-y-3">
              <div>
                <label className="field-label" htmlFor="nueva-clave">
                  Nueva contraseña (mín. 8)
                </label>
                <input
                  id="nueva-clave"
                  type={mostrarClaves ? 'text' : 'password'}
                  value={nuevaClave}
                  onChange={(e) => setNuevaClave(e.target.value)}
                  minLength={8}
                  required
                  autoFocus
                  autoComplete="new-password"
                  className="field-input"
                />
              </div>

              <div>
                <label className="field-label" htmlFor="confirmar-clave">
                  Confirmar contraseña
                </label>
                <input
                  id="confirmar-clave"
                  type={mostrarClaves ? 'text' : 'password'}
                  value={confirmarClave}
                  onChange={(e) => setConfirmarClave(e.target.value)}
                  minLength={8}
                  required
                  autoComplete="new-password"
                  className="field-input"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-600">
                <input
                  type="checkbox"
                  checked={mostrarClaves}
                  onChange={(e) => setMostrarClaves(e.target.checked)}
                  className="h-4 w-4 accent-brand-700"
                />
                Mostrar contraseñas
              </label>

              {errorReset && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-2.5 text-xs text-red-700">
                  {errorReset}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={cerrarReset}
                  disabled={reseteando}
                  className="btn-outline"
                >
                  Cancelar
                </button>
                <button type="submit" disabled={reseteando} className="btn-primary">
                  {reseteando && <Loader2 className="h-4 w-4 animate-spin" />}
                  Restablecer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
