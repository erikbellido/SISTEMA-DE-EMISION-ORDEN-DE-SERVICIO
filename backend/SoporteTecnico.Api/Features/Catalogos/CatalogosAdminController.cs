using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SoporteTecnico.Api.Domain.Constants;
using SoporteTecnico.Api.Domain.Entities;
using SoporteTecnico.Api.Infrastructure.Persistence;

namespace SoporteTecnico.Api.Features.Catalogos;

public sealed record CrearTipoEquipoRequest(string Nombre);
public sealed record CrearMarcaRequest(string Nombre);
public sealed record CrearConceptoRequest(
    string TipoConcepto,
    string Codigo,
    string Descripcion,
    decimal PrecioBase
);
public sealed record CambiarActivoRequest(bool Activo);

public sealed record ConceptoAdminDto(
    int ConceptoId,
    string TipoConcepto,
    string Codigo,
    string Descripcion,
    decimal PrecioBase,
    bool Activo
);

public sealed record CatalogosAdminDto(
    IReadOnlyList<CatalogoItemAdminDto> TiposEquipo,
    IReadOnlyList<CatalogoItemAdminDto> Marcas,
    IReadOnlyList<ConceptoAdminDto> Conceptos
);

public sealed record CatalogoItemAdminDto(int Id, string Nombre);

/// <summary>
/// Mantenimiento de catálogos del taller (tipos de equipo, marcas y conceptos).
/// Solo accesible para el Jefe de Soporte.
/// </summary>
[ApiController]
[Route("api/catalogos")]
[Authorize(Roles = RolesSistema.JefeSoporte)]
public sealed class CatalogosAdminController(SoporteTecnicoDbContext dbContext) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType<CatalogosAdminDto>(StatusCodes.Status200OK)]
    public async Task<ActionResult<CatalogosAdminDto>> Obtener(CancellationToken ct)
    {
        var tipos = await dbContext.TiposEquipo
            .AsNoTracking()
            .OrderBy(t => t.Nombre)
            .Select(t => new CatalogoItemAdminDto(t.TipoEquipoId, t.Nombre))
            .ToListAsync(ct);

        var marcas = await dbContext.Marcas
            .AsNoTracking()
            .OrderBy(m => m.Nombre)
            .Select(m => new CatalogoItemAdminDto(m.MarcaId, m.Nombre))
            .ToListAsync(ct);

        var conceptos = await dbContext.CatalogoConceptosServicio
            .AsNoTracking()
            .OrderBy(c => c.TipoConcepto)
            .ThenBy(c => c.Descripcion)
            .Select(c => new ConceptoAdminDto(
                c.ConceptoId, c.TipoConcepto, c.Codigo, c.Descripcion, c.PrecioBase, c.Activo))
            .ToListAsync(ct);

        return Ok(new CatalogosAdminDto(tipos, marcas, conceptos));
    }

    [HttpPost("tipos-equipo")]
    [ProducesResponseType<CatalogoItemAdminDto>(StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<CatalogoItemAdminDto>> CrearTipoEquipo(
        CrearTipoEquipoRequest request,
        CancellationToken ct)
    {
        var nombre = request.Nombre?.Trim() ?? string.Empty;
        if (nombre.Length is < 2 or > 60)
        {
            return BadRequest(Problema("El nombre debe tener entre 2 y 60 caracteres.", 400));
        }

        if (await dbContext.TiposEquipo.AnyAsync(t => t.Nombre == nombre, ct))
        {
            return Conflict(Problema($"El tipo de equipo '{nombre}' ya existe.", 409));
        }

        var tipo = new TipoEquipo { Nombre = nombre };
        dbContext.TiposEquipo.Add(tipo);
        await dbContext.SaveChangesAsync(ct);

        return Created($"/api/catalogos/tipos-equipo/{tipo.TipoEquipoId}",
            new CatalogoItemAdminDto(tipo.TipoEquipoId, tipo.Nombre));
    }

    [HttpPost("marcas")]
    [ProducesResponseType<CatalogoItemAdminDto>(StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<CatalogoItemAdminDto>> CrearMarca(
        CrearMarcaRequest request,
        CancellationToken ct)
    {
        var nombre = request.Nombre?.Trim() ?? string.Empty;
        if (nombre.Length is < 2 or > 60)
        {
            return BadRequest(Problema("El nombre debe tener entre 2 y 60 caracteres.", 400));
        }

        if (await dbContext.Marcas.AnyAsync(m => m.Nombre == nombre, ct))
        {
            return Conflict(Problema($"La marca '{nombre}' ya existe.", 409));
        }

        var marca = new Marca { Nombre = nombre };
        dbContext.Marcas.Add(marca);
        await dbContext.SaveChangesAsync(ct);

        return Created($"/api/catalogos/marcas/{marca.MarcaId}",
            new CatalogoItemAdminDto(marca.MarcaId, marca.Nombre));
    }

    [HttpPost("conceptos")]
    [ProducesResponseType<ConceptoAdminDto>(StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<ConceptoAdminDto>> CrearConcepto(
        CrearConceptoRequest request,
        CancellationToken ct)
    {
        var tipoConcepto = request.TipoConcepto?.Trim().ToUpperInvariant() ?? string.Empty;
        var codigo = request.Codigo?.Trim().ToUpperInvariant() ?? string.Empty;
        var descripcion = request.Descripcion?.Trim() ?? string.Empty;

        if (tipoConcepto is not (TiposConcepto.Servicio or TiposConcepto.Repuesto))
        {
            return BadRequest(Problema("Tipo de concepto inválido. Use SERVICIO o REPUESTO.", 400));
        }

        if (codigo.Length is < 2 or > 30)
        {
            return BadRequest(Problema("El código debe tener entre 2 y 30 caracteres.", 400));
        }

        if (descripcion.Length is < 3 or > 150)
        {
            return BadRequest(Problema("La descripción debe tener entre 3 y 150 caracteres.", 400));
        }

        if (request.PrecioBase < 0)
        {
            return BadRequest(Problema("El precio base no puede ser negativo.", 400));
        }

        if (await dbContext.CatalogoConceptosServicio.AnyAsync(c => c.Codigo == codigo, ct))
        {
            return Conflict(Problema($"El código '{codigo}' ya existe.", 409));
        }

        var concepto = new CatalogoConceptoServicio
        {
            TipoConcepto = tipoConcepto,
            Codigo = codigo,
            Descripcion = descripcion,
            PrecioBase = request.PrecioBase,
            Activo = true
        };

        dbContext.CatalogoConceptosServicio.Add(concepto);
        await dbContext.SaveChangesAsync(ct);

        return Created($"/api/catalogos/conceptos/{concepto.ConceptoId}",
            new ConceptoAdminDto(concepto.ConceptoId, concepto.TipoConcepto, concepto.Codigo,
                concepto.Descripcion, concepto.PrecioBase, concepto.Activo));
    }

    [HttpPatch("conceptos/{conceptoId:int}/activo")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> CambiarActivoConcepto(
        int conceptoId,
        CambiarActivoRequest request,
        CancellationToken ct)
    {
        var concepto = await dbContext.CatalogoConceptosServicio
            .FirstOrDefaultAsync(c => c.ConceptoId == conceptoId, ct);

        if (concepto is null)
        {
            return NotFound();
        }

        concepto.Activo = request.Activo;
        await dbContext.SaveChangesAsync(ct);

        return NoContent();
    }

    private static ProblemDetails Problema(string detalle, int status) =>
        new() { Title = "Solicitud inválida", Detail = detalle, Status = status };
}
