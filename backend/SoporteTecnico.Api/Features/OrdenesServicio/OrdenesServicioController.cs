using FluentValidation;
using Microsoft.AspNetCore.Mvc;

namespace SoporteTecnico.Api.Features.OrdenesServicio;

[ApiController]
[Route("api/ordenes-servicio")]
public sealed class OrdenesServicioController(
    IOrdenServicioService ordenServicioService,
    IValidator<CrearOrdenServicioRequest> validator) : ControllerBase
{
    [HttpGet("catalogos")]
    [ProducesResponseType<CatalogosRecepcionDto>(StatusCodes.Status200OK)]
    public async Task<ActionResult<CatalogosRecepcionDto>> ObtenerCatalogos(CancellationToken ct)
    {
        var catalogos = await ordenServicioService.ObtenerCatalogosAsync(ct);
        return Ok(catalogos);
    }

    [HttpGet("{codigoOrId}")]
    [ProducesResponseType<OrdenServicioDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<OrdenServicioDto>> ObtenerPorCodigoOId(string codigoOrId, CancellationToken ct)
    {
        var orden = await ordenServicioService.ObtenerOrdenAsync(codigoOrId, ct);
        return orden is null ? NotFound() : Ok(orden);
    }

    [HttpPost]
    [ProducesResponseType<OrdenServicioDto>(StatusCodes.Status201Created)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<OrdenServicioDto>> Crear(
        [FromBody] CrearOrdenServicioRequest request,
        CancellationToken ct)
    {
        var validationResult = await validator.ValidateAsync(request, ct);
        if (!validationResult.IsValid)
        {
            foreach (var error in validationResult.Errors)
            {
                ModelState.AddModelError(error.PropertyName, error.ErrorMessage);
            }
            return ValidationProblem(ModelState);
        }

        var creada = await ordenServicioService.CrearOrdenAsync(request, ct);
        return CreatedAtAction(nameof(ObtenerPorCodigoOId), new { codigoOrId = creada.CodigoOrden }, creada);
    }

    [HttpPatch("{ordenServicioId:int}/estado")]
    [ProducesResponseType<OrdenServicioDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<OrdenServicioDto>> CambiarEstado(
        int ordenServicioId,
        [FromBody] CambiarEstadoOrdenRequest request,
        CancellationToken ct)
    {
        try
        {
            var actualizada = await ordenServicioService.CambiarEstadoAsync(ordenServicioId, request, ct);
            return Ok(actualizada);
        }
        catch (KeyNotFoundException)
        {
            return NotFound();
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new ProblemDetails { Title = "Transición inválida", Detail = ex.Message });
        }
    }
}
