using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json.Serialization;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using SoporteTecnico.Api.Domain.Constants;
using SoporteTecnico.Api.Domain.Entities;
using SoporteTecnico.Api.Infrastructure.Persistence;

namespace SoporteTecnico.Api.Infrastructure.Services;

public sealed class DocumentoIdentidadService(
    HttpClient httpClient,
    SoporteTecnicoDbContext dbContext,
    IOptions<DocumentoIdentidadOptions> options,
    ILogger<DocumentoIdentidadService> logger) : IDocumentoIdentidadService
{
    private readonly DocumentoIdentidadOptions _options = options.Value;

    public async Task<ClienteDocumentoDto?> ConsultarYCachearAsync(string numeroDocumento, CancellationToken ct = default)
    {
        var numero = numeroDocumento.Trim();
        var tipoDocumento = DeterminarTipoDocumento(numero)
            ?? throw new ArgumentException("El documento debe tener 8 dígitos (DNI) o 11 dígitos válidos (RUC).", nameof(numeroDocumento));

        // 1. Caché local en SQL Server (tablas Personas / Clientes)
        var personaLocal = await dbContext.Personas
            .Include(p => p.Cliente)
            .FirstOrDefaultAsync(p => p.NumeroDocumento == numero, ct);

        if (personaLocal is not null)
        {
            var clienteId = await AsegurarRegistroClienteAsync(personaLocal, ct);
            return MapToDto(personaLocal, clienteId, desdeCacheLocal: true);
        }

        // 2. Consulta externa a RENIEC (DNI) o SUNAT (RUC) mediante HttpClient tipado
        var datosExternos = tipoDocumento == TiposDocumento.Dni
            ? await ConsultarReniecAsync(numero, ct)
            : await ConsultarSunatAsync(numero, ct);

        if (datosExternos is null)
        {
            return null;
        }

        // 3. Persistir en SQL Server para futuras consultas sin consumo de API externa
        var ahora = DateTime.Now;
        var nuevaPersona = new Persona
        {
            TipoDocumento = tipoDocumento,
            NumeroDocumento = numero,
            Nombres = datosExternos.Nombres,
            ApellidoPaterno = datosExternos.ApellidoPaterno,
            ApellidoMaterno = datosExternos.ApellidoMaterno,
            DireccionFiscal = datosExternos.DireccionFiscal,
            OrigenDatos = tipoDocumento == TiposDocumento.Dni ? OrigenesDatos.Reniec : OrigenesDatos.Sunat,
            FechaConsultaExterna = ahora,
            FechaRegistro = ahora,
            Cliente = new Cliente
            {
                Activo = true,
                FechaAlta = ahora
            }
        };

        try
        {
            dbContext.Personas.Add(nuevaPersona);
            await dbContext.SaveChangesAsync(ct);
            return MapToDto(nuevaPersona, nuevaPersona.Cliente!.ClienteId, desdeCacheLocal: false);
        }
        catch (DbUpdateException ex)
        {
            logger.LogWarning(ex, "Concurrencia al cachear documento {Numero}. Reintentando lectura local.", numero);
            dbContext.Entry(nuevaPersona).State = EntityState.Detached;

            var existente = await dbContext.Personas
                .Include(p => p.Cliente)
                .FirstOrDefaultAsync(p => p.NumeroDocumento == numero, ct);

            if (existente is null) throw;
            var clienteId = await AsegurarRegistroClienteAsync(existente, ct);
            return MapToDto(existente, clienteId, desdeCacheLocal: true);
        }
    }

    private async Task<int> AsegurarRegistroClienteAsync(Persona persona, CancellationToken ct)
    {
        if (persona.Cliente is not null)
        {
            return persona.Cliente.ClienteId;
        }

        var nuevoCliente = new Cliente
        {
            PersonaId = persona.PersonaId,
            Activo = true,
            FechaAlta = DateTime.Now
        };
        dbContext.Clientes.Add(nuevoCliente);
        await dbContext.SaveChangesAsync(ct);
        return nuevoCliente.ClienteId;
    }

    private async Task<DatosExternosResult?> ConsultarReniecAsync(string dni, CancellationToken ct)
    {
        using var request = CrearRequest($"reniec/dni?numero={dni}");
        using var response = await httpClient.SendAsync(request, ct);

        if (response.StatusCode is HttpStatusCode.NotFound or HttpStatusCode.UnprocessableEntity)
        {
            return null;
        }

        response.EnsureSuccessStatusCode();
        var payload = await response.Content.ReadFromJsonAsync<ReniecApiResponse>(cancellationToken: ct);
        var nombres = payload?.Nombres ?? payload?.FirstName;
        if (payload is null || string.IsNullOrWhiteSpace(nombres))
        {
            return null;
        }

        var apellidoPaterno = payload.ApellidoPaterno ?? payload.FirstLastName;
        var apellidoMaterno = payload.ApellidoMaterno ?? payload.SecondLastName;

        return new DatosExternosResult(
            Nombres: nombres.Trim(),
            ApellidoPaterno: apellidoPaterno?.Trim(),
            ApellidoMaterno: apellidoMaterno?.Trim(),
            DireccionFiscal: null);
    }

    private async Task<DatosExternosResult?> ConsultarSunatAsync(string ruc, CancellationToken ct)
    {
        using var request = CrearRequest($"sunat/ruc?numero={ruc}");
        using var response = await httpClient.SendAsync(request, ct);

        if (response.StatusCode is HttpStatusCode.NotFound or HttpStatusCode.UnprocessableEntity)
        {
            return null;
        }

        response.EnsureSuccessStatusCode();
        var payload = await response.Content.ReadFromJsonAsync<SunatApiResponse>(cancellationToken: ct);
        var razonSocial = payload?.RazonSocial ?? payload?.RazonSocialSnake;
        if (payload is null || string.IsNullOrWhiteSpace(razonSocial))
        {
            return null;
        }

        return new DatosExternosResult(
            Nombres: razonSocial.Trim(),
            ApellidoPaterno: null,
            ApellidoMaterno: null,
            DireccionFiscal: payload.Direccion?.Trim());
    }

    private HttpRequestMessage CrearRequest(string relativeUri)
    {
        var request = new HttpRequestMessage(HttpMethod.Get, relativeUri);
        if (!string.IsNullOrWhiteSpace(_options.Token))
        {
            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", _options.Token);
        }
        return request;
    }

    public static string? DeterminarTipoDocumento(string numero)
    {
        if (string.IsNullOrWhiteSpace(numero) || !numero.All(char.IsDigit))
        {
            return null;
        }

        return numero.Length switch
        {
            8 => TiposDocumento.Dni,
            11 when numero.StartsWith("10", StringComparison.Ordinal)
                 || numero.StartsWith("15", StringComparison.Ordinal)
                 || numero.StartsWith("17", StringComparison.Ordinal)
                 || numero.StartsWith("20", StringComparison.Ordinal) => TiposDocumento.Ruc,
            _ => null
        };
    }

    private static ClienteDocumentoDto MapToDto(Persona persona, int clienteId, bool desdeCacheLocal) =>
        new(
            ClienteId: clienteId,
            PersonaId: persona.PersonaId,
            TipoDocumento: persona.TipoDocumento,
            NumeroDocumento: persona.NumeroDocumento,
            Nombres: persona.Nombres,
            ApellidoPaterno: persona.ApellidoPaterno,
            ApellidoMaterno: persona.ApellidoMaterno,
            NombreCompleto: persona.NombreCompleto,
            DireccionFiscal: persona.DireccionFiscal,
            Telefono: persona.Telefono,
            Correo: persona.Correo,
            OrigenDatos: persona.OrigenDatos,
            DesdeCacheLocal: desdeCacheLocal);

    private sealed record DatosExternosResult(
        string Nombres,
        string? ApellidoPaterno,
        string? ApellidoMaterno,
        string? DireccionFiscal);

    private sealed class ReniecApiResponse
    {
        [JsonPropertyName("nombres")]
        public string? Nombres { get; set; }

        [JsonPropertyName("apellidoPaterno")]
        public string? ApellidoPaterno { get; set; }

        [JsonPropertyName("apellidoMaterno")]
        public string? ApellidoMaterno { get; set; }

        [JsonPropertyName("first_name")]
        public string? FirstName { get; set; }

        [JsonPropertyName("first_last_name")]
        public string? FirstLastName { get; set; }

        [JsonPropertyName("second_last_name")]
        public string? SecondLastName { get; set; }
    }

    private sealed class SunatApiResponse
    {
        [JsonPropertyName("razonSocial")]
        public string? RazonSocial { get; set; }

        [JsonPropertyName("razon_social")]
        public string? RazonSocialSnake { get; set; }

        [JsonPropertyName("direccion")]
        public string? Direccion { get; set; }
    }
}
