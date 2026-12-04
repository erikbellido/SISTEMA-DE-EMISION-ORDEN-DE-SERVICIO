using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SoporteTecnico.Api.Infrastructure.Persistence;
using SoporteTecnico.Api.Infrastructure.Security;

namespace SoporteTecnico.Api.Features.Auth;

[ApiController]
[Route("api/auth")]
public sealed class AuthController(
    SoporteTecnicoDbContext dbContext,
    PasswordHasher passwordHasher,
    IJwtTokenService jwtTokenService) : ControllerBase
{
    /// <summary>
    /// Autentica un usuario (técnico o jefe de soporte) y devuelve un token JWT.
    /// </summary>
    [HttpPost("login")]
    [AllowAnonymous]
    [ProducesResponseType<LoginResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<LoginResponse>> Login(LoginRequest request, CancellationToken ct)
    {
        var nombreUsuario = request.NombreUsuario?.Trim() ?? string.Empty;
        if (nombreUsuario.Length == 0 || string.IsNullOrWhiteSpace(request.Password))
        {
            return Unauthorized(Problema("Ingrese usuario y contraseña."));
        }

        var usuario = await dbContext.Usuarios
            .Include(u => u.Persona)
            .Include(u => u.Rol)
            .FirstOrDefaultAsync(u => u.NombreUsuario == nombreUsuario, ct);

        // Bloqueo temporal tras intentos fallidos repetidos (fuerza bruta).
        if (usuario is not null &&
            usuario.BloqueadoHasta is not null &&
            usuario.BloqueadoHasta > DateTime.Now)
        {
            return Unauthorized(Problema(
                $"Cuenta bloqueada temporalmente por intentos fallidos. Intente nuevamente desde las {usuario.BloqueadoHasta:HH:mm}."));
        }

        var credencialesValidas =
            usuario is not null &&
            usuario.Activo &&
            passwordHasher.Verify(request.Password, usuario.PasswordHash);

        if (!credencialesValidas)
        {
            if (usuario is not null && usuario.Activo)
            {
                usuario.IntentosFallidos++;
                if (usuario.IntentosFallidos >= 5)
                {
                    usuario.BloqueadoHasta = DateTime.Now.AddMinutes(15);
                    usuario.IntentosFallidos = 0;
                }

                await dbContext.SaveChangesAsync(ct);
            }

            return Unauthorized(Problema("Usuario o contraseña inválidos, o usuario inactivo."));
        }

        // Si las credenciales son válidas, usuario no puede ser null.
        usuario!.IntentosFallidos = 0;
        usuario.BloqueadoHasta = null;
        usuario.UltimoAcceso = DateTime.Now;
        await dbContext.SaveChangesAsync(ct);

        var (token, expiraEn) = jwtTokenService.CrearToken(usuario);

        return Ok(new LoginResponse(
            token,
            expiraEn,
            new UsuarioSesionDto(
                usuario.UsuarioId,
                usuario.NombreUsuario,
                usuario.Persona.NombreCompleto,
                usuario.Rol.Codigo,
                usuario.Especialidad)));
    }

    /// <summary>
    /// Devuelve los datos de la sesión actual a partir del token JWT.
    /// </summary>
    [HttpGet("me")]
    [Authorize]
    [ProducesResponseType<UsuarioSesionDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<UsuarioSesionDto>> Me(CancellationToken ct)
    {
        var usuarioId = User.ObtenerUsuarioId();
        var usuario = await dbContext.Usuarios
            .AsNoTracking()
            .Include(u => u.Persona)
            .Include(u => u.Rol)
            .FirstOrDefaultAsync(u => u.UsuarioId == usuarioId, ct);

        if (usuario is null || !usuario.Activo)
        {
            return Unauthorized();
        }

        return Ok(new UsuarioSesionDto(
            usuario.UsuarioId,
            usuario.NombreUsuario,
            usuario.Persona.NombreCompleto,
            usuario.Rol.Codigo,
            usuario.Especialidad));
    }

    private static ProblemDetails Problema(string detalle) =>
        new() { Title = "No autorizado", Detail = detalle, Status = StatusCodes.Status401Unauthorized };
}
