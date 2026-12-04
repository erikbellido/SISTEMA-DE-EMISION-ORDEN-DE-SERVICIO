using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Net.Mail;
using SoporteTecnico.Api.Domain.Constants;
using SoporteTecnico.Api.Infrastructure.Persistence;
using SoporteTecnico.Api.Infrastructure.Services;

namespace SoporteTecnico.Api.Features.Clientes;

[ApiController]
[Route("api/clientes")]
[Authorize]
public sealed class ClientesController(
    IDocumentoIdentidadService documentoService,
    SoporteTecnicoDbContext dbContext) : ControllerBase
{
    /// <summary>
    /// Consulta un cliente por DNI (8 dígitos) o RUC (11 dígitos).
    /// Prioriza caché local en SQL Server; si no existe, consulta RENIEC/SUNAT y persiste.
    /// </summary>
    [HttpGet("documento/{numero}")]
    [ProducesResponseType<ClienteDocumentoDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status502BadGateway)]
    public async Task<ActionResult<ClienteDocumentoDto>> ConsultarPorDocumento(string numero, CancellationToken ct)
    {
        var limpio = numero?.Trim() ?? string.Empty;
        if (DocumentoIdentidadService.DeterminarTipoDocumento(limpio) is null)
        {
            return BadRequest(new ProblemDetails
            {
                Title = "Documento inválido",
                Detail = "Ingrese un DNI válido de 8 dígitos o un RUC válido de 11 dígitos (prefijo 10, 15, 17 o 20)."
            });
        }

        try
        {
            var resultado = await documentoService.ConsultarYCachearAsync(limpio, ct);
            if (resultado is null)
            {
                return NotFound(new ProblemDetails
                {
                    Title = "Documento no encontrado",
                    Detail = $"No se encontraron datos para el documento {limpio} en BD local ni en RENIEC/SUNAT."
                });
            }

            return Ok(resultado);
        }
        catch (HttpRequestException ex)
        {
            return StatusCode(StatusCodes.Status502BadGateway, new ProblemDetails
            {
                Title = "Servicio RENIEC/SUNAT no disponible",
                Detail = $"No se pudo consultar el proveedor externo ({ex.Message}). Puede completar el registro manualmente al emitir la orden."
            });
        }
    }

    [HttpPatch("{clienteId:int}/contacto")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> ActualizarContacto(
        int clienteId,
        [FromBody] ActualizarContactoRequest request,
        CancellationToken ct)
    {
        var cliente = await dbContext.Clientes
            .Include(c => c.Persona)
            .FirstOrDefaultAsync(c => c.ClienteId == clienteId, ct);

        if (cliente is null)
        {
            return NotFound();
        }

        if (!string.IsNullOrWhiteSpace(request.Telefono) && !TelefonosPeru.EsCelularValido(request.Telefono))
        {
            return BadRequest(new ProblemDetails
            {
                Title = "Teléfono inválido",
                Detail = TelefonosPeru.Mensaje
            });
        }

        if (!string.IsNullOrWhiteSpace(request.Correo) && !MailAddress.TryCreate(request.Correo.Trim(), out _))
        {
            return BadRequest(new ProblemDetails
            {
                Title = "Correo inválido",
                Detail = "Ingrese un correo electrónico válido."
            });
        }

        cliente.Persona.Telefono = string.IsNullOrWhiteSpace(request.Telefono) ? null : request.Telefono.Trim();
        cliente.Persona.Correo = string.IsNullOrWhiteSpace(request.Correo) ? null : request.Correo.Trim();
        await dbContext.SaveChangesAsync(ct);

        return NoContent();
    }

    public sealed record ActualizarContactoRequest(string? Telefono, string? Correo);
}
