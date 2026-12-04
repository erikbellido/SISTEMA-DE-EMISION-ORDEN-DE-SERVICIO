using System.Security.Claims;
using SoporteTecnico.Api.Domain.Constants;

namespace SoporteTecnico.Api.Infrastructure.Security;

public static class ClaimsPrincipalExtensions
{
    public static int ObtenerUsuarioId(this ClaimsPrincipal user) =>
        int.TryParse(user.FindFirstValue(ClaimTypes.NameIdentifier), out var id) ? id : 0;

    public static string ObtenerNombreUsuario(this ClaimsPrincipal user) =>
        user.FindFirstValue(ClaimTypes.Name) ?? string.Empty;

    public static string ObtenerRol(this ClaimsPrincipal user) =>
        user.FindFirstValue(ClaimTypes.Role) ?? string.Empty;

    public static bool EsJefeSoporte(this ClaimsPrincipal user) =>
        user.IsInRole(RolesSistema.JefeSoporte);
}
