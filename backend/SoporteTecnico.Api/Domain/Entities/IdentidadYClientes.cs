namespace SoporteTecnico.Api.Domain.Entities;

public sealed class Persona
{
    public int PersonaId { get; set; }
    public string TipoDocumento { get; set; } = "DNI";
    public string NumeroDocumento { get; set; } = string.Empty;
    public string Nombres { get; set; } = string.Empty;
    public string? ApellidoPaterno { get; set; }
    public string? ApellidoMaterno { get; set; }
    public string? DireccionFiscal { get; set; }
    public string? Telefono { get; set; }
    public string? Correo { get; set; }
    public string OrigenDatos { get; set; } = "RENIEC";
    public DateTime FechaConsultaExterna { get; set; }
    public DateTime FechaRegistro { get; set; }

    public Cliente? Cliente { get; set; }
    public Usuario? Usuario { get; set; }

    public string NombreCompleto =>
        string.Join(' ', new[] { Nombres, ApellidoPaterno, ApellidoMaterno }
            .Where(s => !string.IsNullOrWhiteSpace(s)));
}

public sealed class Rol
{
    public byte RolId { get; set; }
    public string Codigo { get; set; } = string.Empty;
    public string Nombre { get; set; } = string.Empty;
    public string? Descripcion { get; set; }

    public ICollection<Usuario> Usuarios { get; set; } = [];
}

public sealed class Usuario
{
    public int UsuarioId { get; set; }
    public int PersonaId { get; set; }
    public byte RolId { get; set; }
    public string NombreUsuario { get; set; } = string.Empty;
    public string PasswordHash { get; set; } = string.Empty;
    public string? Especialidad { get; set; }
    public bool Activo { get; set; } = true;
    public int IntentosFallidos { get; set; }
    public DateTime? BloqueadoHasta { get; set; }
    public int? CreadoPorUsuarioId { get; set; }
    public DateTime? UltimoAcceso { get; set; }
    public DateTime FechaCreacion { get; set; }

    public Persona Persona { get; set; } = null!;
    public Rol Rol { get; set; } = null!;
    public Usuario? CreadoPorUsuario { get; set; }
}

public sealed class Cliente
{
    public int ClienteId { get; set; }
    public int PersonaId { get; set; }
    public string? Observaciones { get; set; }
    public bool Activo { get; set; } = true;
    public DateTime FechaAlta { get; set; }

    public Persona Persona { get; set; } = null!;
    public ICollection<EquipoCliente> Equipos { get; set; } = [];
    public ICollection<OrdenServicio> OrdenesServicio { get; set; } = [];
}
