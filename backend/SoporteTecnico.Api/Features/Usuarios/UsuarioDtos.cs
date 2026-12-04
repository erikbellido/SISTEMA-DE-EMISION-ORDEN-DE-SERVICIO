namespace SoporteTecnico.Api.Features.Usuarios;

public sealed record UsuarioAdminDto(
    int UsuarioId,
    string NombreUsuario,
    string NombreCompleto,
    string TipoDocumento,
    string NumeroDocumento,
    string? Telefono,
    string? Correo,
    string RolCodigo,
    string RolNombre,
    string? Especialidad,
    bool Activo,
    DateTime FechaCreacion,
    DateTime? UltimoAcceso
);

public sealed record CrearUsuarioRequest(
    string TipoDocumento,
    string NumeroDocumento,
    string Nombres,
    string? ApellidoPaterno,
    string? ApellidoMaterno,
    string? Telefono,
    string? Correo,
    string NombreUsuario,
    string Password,
    string? Especialidad,
    string RolCodigo = "TECNICO"
);

public sealed record CambiarActivoUsuarioRequest(bool Activo);

public sealed record ResetearPasswordRequest(string NuevaPassword);
