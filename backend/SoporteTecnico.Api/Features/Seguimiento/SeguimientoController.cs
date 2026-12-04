using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SoporteTecnico.Api.Infrastructure.Persistence;

namespace SoporteTecnico.Api.Features.Seguimiento;

public sealed record SeguimientoEstadoDto(string Estado, DateTime Fecha);

public sealed record SeguimientoOrdenDto(
    string CodigoOrden,
    string EstadoActual,
    string TipoIntervencion,
    DateTime FechaIngreso,
    DateTime? FechaEstimadaEntrega,
    DateTime? FechaEntregaReal,
    string ClienteNombre,
    IReadOnlyList<string> Equipos,
    bool EsGarantiaTienda,
    IReadOnlyList<SeguimientoEstadoDto> Historial
);

/// <summary>
/// Consulta pública (sin sesión) del avance de una orden, pensada para el QR
/// impreso en el comprobante. Requiere el token aleatorio que solo trae el QR.
/// No expone documento, teléfono, dirección, falla, diagnóstico ni montos.
/// </summary>
[ApiController]
[AllowAnonymous]
[Route("api/seguimiento")]
public sealed class SeguimientoController(SoporteTecnicoDbContext dbContext) : ControllerBase
{
    [HttpGet("{codigo}")]
    [ProducesResponseType<SeguimientoOrdenDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<SeguimientoOrdenDto>> Obtener(
        string codigo,
        [FromQuery] string? t,
        CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(t))
        {
            return NotFound();
        }

        var codigoNormalizado = codigo.Trim().ToUpperInvariant();
        var tokenNormalizado = t.Trim().ToLowerInvariant();

        var orden = await dbContext.OrdenesServicio
            .AsNoTracking()
            .Include(o => o.Cliente).ThenInclude(c => c.Persona)
            .Include(o => o.EquipoCliente).ThenInclude(e => e.TipoEquipo)
            .Include(o => o.EquipoCliente).ThenInclude(e => e.Marca)
            .Include(o => o.Equipos).ThenInclude(e => e.EquipoCliente).ThenInclude(e => e.TipoEquipo)
            .Include(o => o.Equipos).ThenInclude(e => e.EquipoCliente).ThenInclude(e => e.Marca)
            .Include(o => o.HistorialEstados)
            .FirstOrDefaultAsync(
                o => o.CodigoOrden == codigoNormalizado && o.TokenSeguimiento == tokenNormalizado,
                ct);

        if (orden is null)
        {
            return NotFound();
        }

        var equipos = orden.Equipos
            .OrderBy(e => e.Posicion)
            .Select(e => string.Join(' ', new[]
            {
                e.EquipoCliente.TipoEquipo.Nombre,
                e.EquipoCliente.Marca.Nombre,
                e.EquipoCliente.Modelo
            }.Where(parte => !string.IsNullOrWhiteSpace(parte))))
            .ToList();

        if (equipos.Count == 0)
        {
            equipos.Add(string.Join(' ', new[]
            {
                orden.EquipoCliente.TipoEquipo.Nombre,
                orden.EquipoCliente.Marca.Nombre,
                orden.EquipoCliente.Modelo
            }.Where(parte => !string.IsNullOrWhiteSpace(parte))));
        }

        var dto = new SeguimientoOrdenDto(
            orden.CodigoOrden,
            orden.EstadoActual,
            orden.TipoIntervencion,
            orden.FechaIngreso,
            orden.FechaEstimadaEntrega,
            orden.FechaEntregaReal,
            EnmascararNombre(orden.Cliente.Persona.Nombres, orden.Cliente.Persona.ApellidoPaterno),
            equipos,
            orden.Equipos.Any(e => e.EsGarantiaTienda) || orden.EsGarantiaTienda,
            orden.HistorialEstados
                .OrderBy(h => h.FechaCambio)
                .Select(h => new SeguimientoEstadoDto(h.EstadoNuevo, h.FechaCambio))
                .ToList());

        return Ok(dto);
    }

    private static string EnmascararNombre(string? nombres, string? apellidoPaterno)
    {
        var primerNombre = nombres?
            .Trim()
            .Split(' ', StringSplitOptions.RemoveEmptyEntries)
            .FirstOrDefault();

        if (string.IsNullOrWhiteSpace(primerNombre))
        {
            primerNombre = "Cliente";
        }

        var inicial = string.IsNullOrWhiteSpace(apellidoPaterno)
            ? string.Empty
            : $" {char.ToUpperInvariant(apellidoPaterno.Trim()[0])}.";

        return primerNombre + inicial;
    }
}
