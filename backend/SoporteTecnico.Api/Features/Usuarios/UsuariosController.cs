using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Net.Mail;
using SoporteTecnico.Api.Domain.Constants;
using SoporteTecnico.Api.Domain.Entities;
using SoporteTecnico.Api.Infrastructure.Persistence;
using SoporteTecnico.Api.Infrastructure.Security;

namespace SoporteTecnico.Api.Features.Usuarios;

/// <summary>
/// Gestión de usuarios del taller. Solo accesible para el Jefe de Soporte.
/// </summary>
[ApiController]
[Route("api/usuarios")]
[Authorize(Roles = RolesSistema.JefeSoporte)]
public sealed class UsuariosController(
    SoporteTecnicoDbContext dbContext,
    PasswordHasher passwordHasher) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType<IReadOnlyList<UsuarioAdminDto>>(StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<UsuarioAdminDto>>> Listar(CancellationToken ct)
    {
        var usuarios = await dbContext.Usuarios
            .AsNoTracking()
            .Include(u => u.Persona)
            .Include(u => u.Rol)
            .OrderBy(u => u.Rol.RolId)
            .ThenBy(u => u.Persona.Nombres)
            .Select(u => new UsuarioAdminDto(
                u.UsuarioId,
                u.NombreUsuario,
                u.Persona.Nombres + " " + (u.Persona.ApellidoPaterno ?? ""),
                u.Persona.TipoDocumento,
                u.Persona.NumeroDocumento,
                u.Persona.Telefono,
                u.Persona.Correo,
                u.Rol.Codigo,
                u.Rol.Nombre,
                u.Especialidad,
                u.Activo,
                u.FechaCreacion,
                u.UltimoAcceso))
            .ToListAsync(ct);

        return Ok(usuarios);
    }

    /// <summary>
    /// Da de alta un usuario técnico (o jefe) reutilizando la Persona si el documento ya existe.
    /// </summary>
    [HttpPost]
    [ProducesResponseType<UsuarioAdminDto>(StatusCodes.Status201Created)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<UsuarioAdminDto>> Crear(CrearUsuarioRequest request, CancellationToken ct)
    {
        var tipoDocumento = TiposDocumento.Dni;
        var numeroDocumento = request.NumeroDocumento?.Trim() ?? string.Empty;
        var nombreUsuario = request.NombreUsuario?.Trim() ?? string.Empty;
        var rolCodigo = request.RolCodigo?.Trim().ToUpperInvariant() ?? RolesSistema.Tecnico;

        if (!string.IsNullOrWhiteSpace(request.TipoDocumento) &&
            !string.Equals(request.TipoDocumento.Trim(), TiposDocumento.Dni, StringComparison.OrdinalIgnoreCase))
        {
            ModelState.AddModelError(nameof(request.TipoDocumento), "Solo se permiten usuarios con DNI.");
        }

        if (numeroDocumento.Length != 8 || !numeroDocumento.All(char.IsDigit))
        {
            ModelState.AddModelError(nameof(request.NumeroDocumento), "El DNI debe tener 8 dígitos numéricos.");
        }

        if (string.IsNullOrWhiteSpace(request.ApellidoPaterno))
        {
            ModelState.AddModelError(nameof(request.ApellidoPaterno), "El apellido paterno es obligatorio.");
        }

        if (!string.IsNullOrWhiteSpace(request.Telefono) && !TelefonosPeru.EsCelularValido(request.Telefono))
        {
            ModelState.AddModelError(nameof(request.Telefono), TelefonosPeru.Mensaje);
        }

        if (!string.IsNullOrWhiteSpace(request.Correo) && !MailAddress.TryCreate(request.Correo.Trim(), out _))
        {
            ModelState.AddModelError(nameof(request.Correo), "Ingrese un correo electrónico válido.");
        }

        if (string.IsNullOrWhiteSpace(request.Nombres) || request.Nombres.Trim().Length > 150)
        {
            ModelState.AddModelError(nameof(request.Nombres), "Ingrese nombres o razón social (máx. 150).");
        }

        if (nombreUsuario.Length is < 3 or > 50 ||
            !nombreUsuario.All(c => char.IsLetterOrDigit(c) || c is '.' or '_' or '-'))
        {
            ModelState.AddModelError(nameof(request.NombreUsuario), "Usuario de 3 a 50 caracteres (letras, números, . _ -).");
        }

        if (string.IsNullOrWhiteSpace(request.Password) || request.Password.Length < 8)
        {
            ModelState.AddModelError(nameof(request.Password), "La contraseña debe tener al menos 8 caracteres.");
        }

        if (rolCodigo is not (RolesSistema.Tecnico or RolesSistema.JefeSoporte))
        {
            ModelState.AddModelError(nameof(request.RolCodigo), "Rol inválido. Use TECNICO o JEFE_SOPORTE.");
        }

        if (!ModelState.IsValid)
        {
            return ValidationProblem(ModelState);
        }

        var rol = await dbContext.Roles.FirstOrDefaultAsync(r => r.Codigo == rolCodigo, ct);
        if (rol is null)
        {
            return Conflict(Problema("El rol solicitado no existe en la base de datos. Ejecute el script de datos semilla."));
        }

        var usuarioExistente = await dbContext.Usuarios
            .FirstOrDefaultAsync(u => u.NombreUsuario == nombreUsuario, ct);
        if (usuarioExistente is not null)
        {
            return Conflict(Problema($"El nombre de usuario '{nombreUsuario}' ya está en uso."));
        }

        var persona = await dbContext.Personas
            .Include(p => p.Usuario)
            .FirstOrDefaultAsync(p => p.NumeroDocumento == numeroDocumento, ct);

        if (persona is not null && persona.Usuario is not null)
        {
            return Conflict(Problema($"El documento {numeroDocumento} ya tiene un usuario asignado."));
        }

        var ahora = DateTime.Now;
        if (persona is null)
        {
            persona = new Persona
            {
                TipoDocumento = tipoDocumento,
                NumeroDocumento = numeroDocumento,
                Nombres = request.Nombres.Trim(),
                ApellidoPaterno = NullIfWhiteSpace(request.ApellidoPaterno),
                ApellidoMaterno = NullIfWhiteSpace(request.ApellidoMaterno),
                Telefono = NullIfWhiteSpace(request.Telefono),
                Correo = NullIfWhiteSpace(request.Correo),
                OrigenDatos = OrigenesDatos.Manual,
                FechaConsultaExterna = ahora,
                FechaRegistro = ahora
            };
            dbContext.Personas.Add(persona);
        }
        else
        {
            if (!string.IsNullOrWhiteSpace(request.Telefono))
                persona.Telefono = request.Telefono.Trim();
            if (!string.IsNullOrWhiteSpace(request.Correo))
                persona.Correo = request.Correo.Trim();
        }

        var usuario = new Usuario
        {
            Persona = persona,
            RolId = rol.RolId,
            NombreUsuario = nombreUsuario,
            PasswordHash = passwordHasher.Hash(request.Password),
            Especialidad = NullIfWhiteSpace(request.Especialidad),
            Activo = true,
            CreadoPorUsuarioId = User.ObtenerUsuarioId(),
            FechaCreacion = ahora
        };

        dbContext.Usuarios.Add(usuario);
        await dbContext.SaveChangesAsync(ct);

        var dto = new UsuarioAdminDto(
            usuario.UsuarioId,
            usuario.NombreUsuario,
            persona.NombreCompleto,
            persona.TipoDocumento,
            persona.NumeroDocumento,
            persona.Telefono,
            persona.Correo,
            rol.Codigo,
            rol.Nombre,
            usuario.Especialidad,
            usuario.Activo,
            usuario.FechaCreacion,
            usuario.UltimoAcceso);

        return Created($"/api/usuarios/{usuario.UsuarioId}", dto);
    }

    [HttpPatch("{usuarioId:int}/activo")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> CambiarActivo(
        int usuarioId,
        CambiarActivoUsuarioRequest request,
        CancellationToken ct)
    {
        if (usuarioId == User.ObtenerUsuarioId())
        {
            return BadRequest(Problema("No puede desactivar su propio usuario.", StatusCodes.Status400BadRequest));
        }

        var usuario = await dbContext.Usuarios.FirstOrDefaultAsync(u => u.UsuarioId == usuarioId, ct);
        if (usuario is null)
        {
            return NotFound();
        }

        usuario.Activo = request.Activo;
        await dbContext.SaveChangesAsync(ct);

        return NoContent();
    }

    [HttpPatch("{usuarioId:int}/password")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> ResetearPassword(
        int usuarioId,
        ResetearPasswordRequest request,
        CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(request.NuevaPassword) || request.NuevaPassword.Length < 8)
        {
            ModelState.AddModelError(nameof(request.NuevaPassword), "La contraseña debe tener al menos 8 caracteres.");
            return ValidationProblem(ModelState);
        }

        var usuario = await dbContext.Usuarios.FirstOrDefaultAsync(u => u.UsuarioId == usuarioId, ct);
        if (usuario is null)
        {
            return NotFound();
        }

        usuario.PasswordHash = passwordHasher.Hash(request.NuevaPassword);
        await dbContext.SaveChangesAsync(ct);

        return NoContent();
    }

    private static ProblemDetails Problema(string detalle, int status = StatusCodes.Status409Conflict) =>
        new() { Title = status == StatusCodes.Status409Conflict ? "Conflicto" : "Solicitud inválida", Detail = detalle, Status = status };

    private static string? NullIfWhiteSpace(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}
