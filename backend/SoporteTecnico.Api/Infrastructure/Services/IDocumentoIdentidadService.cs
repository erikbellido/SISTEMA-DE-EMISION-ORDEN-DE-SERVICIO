namespace SoporteTecnico.Api.Infrastructure.Services;

public sealed class DocumentoIdentidadOptions
{
    public const string SectionName = "DocumentoIdentidadApi";

    public string BaseUrl { get; set; } = "https://api.apis.net.pe/v2/";
    public string Token { get; set; } = string.Empty;
    public int TimeoutSeconds { get; set; } = 8;
}

public sealed record ClienteDocumentoDto(
    int? ClienteId,
    int? PersonaId,
    string TipoDocumento,
    string NumeroDocumento,
    string Nombres,
    string? ApellidoPaterno,
    string? ApellidoMaterno,
    string NombreCompleto,
    string? DireccionFiscal,
    string? Telefono,
    string? Correo,
    string OrigenDatos,
    bool DesdeCacheLocal
);

public interface IDocumentoIdentidadService
{
    Task<ClienteDocumentoDto?> ConsultarYCachearAsync(string numeroDocumento, CancellationToken ct = default);
}
