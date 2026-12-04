namespace SoporteTecnico.Api.Features.Auth;

public sealed record LoginRequest(string NombreUsuario, string Password);

public sealed record UsuarioSesionDto(
    int UsuarioId,
    string NombreUsuario,
    string NombreCompleto,
    string RolCodigo,
    string? Especialidad
);

public sealed record LoginResponse(
    string Token,
    DateTime ExpiraEn,
    UsuarioSesionDto Usuario
);
