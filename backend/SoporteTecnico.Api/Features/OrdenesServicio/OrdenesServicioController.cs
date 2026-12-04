using FluentValidation;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SoporteTecnico.Api.Infrastructure.Security;

namespace SoporteTecnico.Api.Features.OrdenesServicio;

[ApiController]
[Route("api/ordenes-servicio")]
[Authorize]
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

    /// <summary>
    /// Lista las órdenes del taller (todas las ven los usuarios autenticados).
    /// </summary>
    [HttpGet]
    [ProducesResponseType<IReadOnlyList<OrdenServicioResumenDto>>(StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<OrdenServicioResumenDto>>> Listar(
        [FromQuery] string? estado,
        [FromQuery] string? prioridad,
        [FromQuery] string? buscar,
        CancellationToken ct)
    {
        var ordenes = await ordenServicioService.ListarOrdenesAsync(estado, prioridad, buscar, ct);
        return Ok(ordenes);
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
        var usuarioId = User.ObtenerUsuarioId();
        var esJefe = User.EsJefeSoporte();

        // El receptor siempre es el usuario autenticado; un técnico solo puede
        // asignarse a sí mismo, mientras que el jefe puede asignar a cualquier técnico.
        var solicitud = request with
        {
            UsuarioReceptorId = usuarioId,
            UsuarioAsignadoId = esJefe ? request.UsuarioAsignadoId : usuarioId
        };

        var validationResult = await validator.ValidateAsync(solicitud, ct);
        if (!validationResult.IsValid)
        {
            foreach (var error in validationResult.Errors)
            {
                ModelState.AddModelError(error.PropertyName, error.ErrorMessage);
            }
            return ValidationProblem(ModelState);
        }

        try
        {
            var creada = await ordenServicioService.CrearOrdenAsync(solicitud, ct);
            return CreatedAtAction(nameof(ObtenerPorCodigoOId), new { codigoOrId = creada.CodigoOrden }, creada);
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new ProblemDetails { Title = "Datos inválidos", Detail = ex.Message });
        }
    }

    [HttpPatch("{ordenServicioId:int}/estado")]
    [ProducesResponseType<OrdenServicioDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<OrdenServicioDto>> CambiarEstado(
        int ordenServicioId,
        [FromBody] CambiarEstadoOrdenRequest request,
        CancellationToken ct)
    {
        var solicitud = new CambiarEstadoOrdenRequest(
            User.ObtenerUsuarioId(),
            request.EstadoNuevo,
            request.Comentario);

        try
        {
            var actualizada = await ordenServicioService
                .CambiarEstadoAsync(ordenServicioId, solicitud, User.EsJefeSoporte(), ct);
            return Ok(actualizada);
        }
        catch (KeyNotFoundException)
        {
            return NotFound();
        }
        catch (UnauthorizedAccessException ex)
        {
            return StatusCode(StatusCodes.Status403Forbidden,
                new ProblemDetails { Title = "Sin permiso", Detail = ex.Message });
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new ProblemDetails { Title = "Transición inválida", Detail = ex.Message });
        }
    }

    /// <summary>
    /// Ajustes posteriores a la emisión (presupuesto, prioridad, fecha, diagnósticos).
    /// </summary>
    [HttpPatch("{ordenServicioId:int}")]
    [ProducesResponseType<OrdenServicioDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<OrdenServicioDto>> Actualizar(
        int ordenServicioId,
        [FromBody] ActualizarOrdenRequest request,
        CancellationToken ct)
    {
        try
        {
            var actualizada = await ordenServicioService.ActualizarOrdenAsync(
                ordenServicioId, request, User.ObtenerUsuarioId(), User.EsJefeSoporte(), ct);
            return Ok(actualizada);
        }
        catch (KeyNotFoundException)
        {
            return NotFound();
        }
        catch (UnauthorizedAccessException ex)
        {
            return StatusCode(StatusCodes.Status403Forbidden,
                new ProblemDetails { Title = "Sin permiso", Detail = ex.Message });
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new ProblemDetails { Title = "Ajuste inválido", Detail = ex.Message });
        }
    }
}
