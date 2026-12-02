using Microsoft.EntityFrameworkCore;
using SoporteTecnico.Api.Domain.Constants;
using SoporteTecnico.Api.Domain.Entities;
using SoporteTecnico.Api.Infrastructure.Persistence;

namespace SoporteTecnico.Api.Features.OrdenesServicio;

public interface IOrdenServicioService
{
    Task<CatalogosRecepcionDto> ObtenerCatalogosAsync(CancellationToken ct = default);
    Task<OrdenServicioDto> CrearOrdenAsync(CrearOrdenServicioRequest request, CancellationToken ct = default);
    Task<OrdenServicioDto?> ObtenerOrdenAsync(string codigoOrId, CancellationToken ct = default);
    Task<OrdenServicioDto> CambiarEstadoAsync(int ordenServicioId, CambiarEstadoOrdenRequest request, CancellationToken ct = default);
}

public sealed class OrdenServicioService(SoporteTecnicoDbContext dbContext) : IOrdenServicioService
{
    private const decimal IgvFactor = 1.18m;

    public async Task<CatalogosRecepcionDto> ObtenerCatalogosAsync(CancellationToken ct = default)
    {
        var tiposEquipo = await dbContext.TiposEquipo
            .AsNoTracking()
            .OrderBy(t => t.Nombre)
            .Select(t => new CatalogoItemSimpleDto(t.TipoEquipoId, t.Nombre))
            .ToListAsync(ct);

        var marcas = await dbContext.Marcas
            .AsNoTracking()
            .OrderBy(m => m.Nombre)
            .Select(m => new CatalogoItemSimpleDto(m.MarcaId, m.Nombre))
            .ToListAsync(ct);

        var checklist = await dbContext.ItemsChecklist
            .AsNoTracking()
            .Where(i => i.Activo)
            .OrderBy(i => i.ItemChecklistId)
            .Select(i => new CatalogoItemSimpleDto(i.ItemChecklistId, i.Descripcion))
            .ToListAsync(ct);

        var conceptos = await dbContext.CatalogoConceptosServicio
            .AsNoTracking()
            .Where(c => c.Activo)
            .OrderBy(c => c.TipoConcepto)
            .ThenBy(c => c.Descripcion)
            .Select(c => new ConceptoCatalogoDto(c.ConceptoId, c.TipoConcepto, c.Codigo, c.Descripcion, c.PrecioBase))
            .ToListAsync(ct);

        var tecnicos = await dbContext.Usuarios
            .AsNoTracking()
            .Where(u => u.Activo)
            .Include(u => u.Persona)
            .Include(u => u.Rol)
            .OrderBy(u => u.Persona.Nombres)
            .Select(u => new TecnicoResumenDto(
                u.UsuarioId,
                u.Persona.Nombres + " " + (u.Persona.ApellidoPaterno ?? ""),
                u.Especialidad,
                u.Rol.Codigo))
            .ToListAsync(ct);

        return new CatalogosRecepcionDto(tiposEquipo, marcas, checklist, conceptos, tecnicos);
    }

    public async Task<OrdenServicioDto> CrearOrdenAsync(CrearOrdenServicioRequest request, CancellationToken ct = default)
    {
        var strategy = dbContext.Database.CreateExecutionStrategy();
        var ordenIdCreada = await strategy.ExecuteAsync(async () =>
        {
            await using var transaction = await dbContext.Database.BeginTransactionAsync(ct);

            var ahora = DateTime.Now;
            var numeroDoc = request.Cliente.NumeroDocumento.Trim();

            // 1. Resolver o crear Persona + Cliente
            var persona = await dbContext.Personas
                .Include(p => p.Cliente)
                .FirstOrDefaultAsync(p => p.NumeroDocumento == numeroDoc, ct);

            if (persona is null)
            {
                persona = new Persona
                {
                    TipoDocumento = request.Cliente.TipoDocumento,
                    NumeroDocumento = numeroDoc,
                    Nombres = request.Cliente.Nombres.Trim(),
                    ApellidoPaterno = NullIfWhiteSpace(request.Cliente.ApellidoPaterno),
                    ApellidoMaterno = NullIfWhiteSpace(request.Cliente.ApellidoMaterno),
                    DireccionFiscal = NullIfWhiteSpace(request.Cliente.DireccionFiscal),
                    Telefono = NullIfWhiteSpace(request.Cliente.Telefono),
                    Correo = NullIfWhiteSpace(request.Cliente.Correo),
                    OrigenDatos = request.Cliente.OrigenDatos is OrigenesDatos.Reniec or OrigenesDatos.Sunat
                        ? request.Cliente.OrigenDatos
                        : OrigenesDatos.Manual,
                    FechaConsultaExterna = ahora,
                    FechaRegistro = ahora
                };
                dbContext.Personas.Add(persona);
                await dbContext.SaveChangesAsync(ct);
            }
            else
            {
                if (!string.IsNullOrWhiteSpace(request.Cliente.Telefono))
                    persona.Telefono = request.Cliente.Telefono.Trim();
                if (!string.IsNullOrWhiteSpace(request.Cliente.Correo))
                    persona.Correo = request.Cliente.Correo.Trim();
                if (!string.IsNullOrWhiteSpace(request.Cliente.DireccionFiscal))
                    persona.DireccionFiscal = request.Cliente.DireccionFiscal.Trim();
            }

            var cliente = persona.Cliente;
            if (cliente is null)
            {
                cliente = new Cliente
                {
                    PersonaId = persona.PersonaId,
                    Activo = true,
                    FechaAlta = ahora
                };
                dbContext.Clientes.Add(cliente);
                await dbContext.SaveChangesAsync(ct);
            }

            // 2. Resolver EquipoCliente (reutiliza por Número de Serie si existe)
            var serie = NullIfWhiteSpace(request.Equipo.NumeroSerie);
            EquipoCliente? equipo = null;

            if (serie is not null)
            {
                equipo = await dbContext.EquiposCliente
                    .FirstOrDefaultAsync(e => e.NumeroSerie == serie, ct);
            }

            if (equipo is null)
            {
                equipo = new EquipoCliente
                {
                    ClienteId = cliente.ClienteId,
                    TipoEquipoId = request.Equipo.TipoEquipoId,
                    MarcaId = request.Equipo.MarcaId,
                    Modelo = request.Equipo.Modelo.Trim(),
                    NumeroSerie = serie,
                    Color = NullIfWhiteSpace(request.Equipo.Color),
                    FechaRegistro = ahora
                };
                dbContext.EquiposCliente.Add(equipo);
                await dbContext.SaveChangesAsync(ct);
            }

            // 3. Generar correlativo anual desde SEQUENCE SQL Server (ej. OS-2026-00001)
            var correlativo = await dbContext.ObtenerSiguienteCorrelativoOrdenAsync(ct);
            var codigoOrden = $"OS-{ahora.Year}-{correlativo:D5}";

            // 4. Registrar Orden de Servicio
            var orden = new OrdenServicio
            {
                CodigoOrden = codigoOrden,
                ClienteId = cliente.ClienteId,
                EquipoClienteId = equipo.EquipoClienteId,
                UsuarioReceptorId = request.UsuarioReceptorId,
                UsuarioAsignadoId = request.UsuarioAsignadoId,
                EstadoActual = EstadosOrdenServicio.Recibido,
                Prioridad = request.Prioridad,
                FallaReportada = request.FallaReportada.Trim(),
                DiagnosticoTecnico = NullIfWhiteSpace(request.DiagnosticoTecnico),
                AccesoriosEntregados = NullIfWhiteSpace(request.AccesoriosEntregados),
                ClaveAccesoEquipo = NullIfWhiteSpace(request.ClaveAccesoEquipo),
                FechaIngreso = ahora,
                FechaEstimadaEntrega = request.FechaEstimadaEntrega,
                EsGarantiaTienda = request.EsGarantiaTienda
            };

            foreach (var item in request.Checklist.DistinctBy(c => c.ItemChecklistId))
            {
                orden.ChecklistRecepcion.Add(new OrdenChecklistRecepcion
                {
                    ItemChecklistId = item.ItemChecklistId,
                    EstadoItem = item.EstadoItem,
                    Observacion = NullIfWhiteSpace(item.Observacion)
                });
            }

            orden.HistorialEstados.Add(new HistorialEstadoOS
            {
                UsuarioId = request.UsuarioReceptorId,
                EstadoAnterior = null,
                EstadoNuevo = EstadosOrdenServicio.Recibido,
                Comentario = "Recepción inicial del equipo y emisión de Orden de Servicio.",
                FechaCambio = ahora
            });

            foreach (var det in request.Detalles)
            {
                orden.Detalles.Add(new DetalleOrdenServicio
                {
                    ConceptoId = det.ConceptoId,
                    UsuarioRealizoId = request.UsuarioAsignadoId,
                    Cantidad = det.Cantidad,
                    PrecioUnitario = det.PrecioUnitario,
                    Descuento = det.Descuento,
                    NotaDetalle = NullIfWhiteSpace(det.NotaDetalle),
                    FechaRegistro = ahora
                });
            }

            dbContext.OrdenesServicio.Add(orden);
            await dbContext.SaveChangesAsync(ct);
            await transaction.CommitAsync(ct);

            return orden.OrdenServicioId;
        });

        return (await ObtenerOrdenPorIdInternoAsync(ordenIdCreada, ct))!;
    }

    public async Task<OrdenServicioDto?> ObtenerOrdenAsync(string codigoOrId, CancellationToken ct = default)
    {
        if (int.TryParse(codigoOrId, out var id))
        {
            return await ObtenerOrdenPorIdInternoAsync(id, ct);
        }

        var ordenId = await dbContext.OrdenesServicio
            .AsNoTracking()
            .Where(o => o.CodigoOrden == codigoOrId.Trim().ToUpperInvariant())
            .Select(o => (int?)o.OrdenServicioId)
            .FirstOrDefaultAsync(ct);

        return ordenId is null ? null : await ObtenerOrdenPorIdInternoAsync(ordenId.Value, ct);
    }

    public async Task<OrdenServicioDto> CambiarEstadoAsync(
        int ordenServicioId,
        CambiarEstadoOrdenRequest request,
        CancellationToken ct = default)
    {
        var orden = await dbContext.OrdenesServicio
            .FirstOrDefaultAsync(o => o.OrdenServicioId == ordenServicioId, ct)
            ?? throw new KeyNotFoundException($"Orden de servicio {ordenServicioId} no encontrada.");

        if (!EstadosOrdenServicio.EsTransicionValida(orden.EstadoActual, request.EstadoNuevo))
        {
            throw new InvalidOperationException(
                $"Transición de estado no permitida: {orden.EstadoActual} -> {request.EstadoNuevo}.");
        }

        var estadoAnterior = orden.EstadoActual;
        var ahora = DateTime.Now;
        orden.EstadoActual = request.EstadoNuevo;

        if (request.EstadoNuevo == EstadosOrdenServicio.Entregado)
        {
            orden.FechaEntregaReal = ahora;
        }

        dbContext.HistorialEstadosOS.Add(new HistorialEstadoOS
        {
            OrdenServicioId = orden.OrdenServicioId,
            UsuarioId = request.UsuarioId,
            EstadoAnterior = estadoAnterior,
            EstadoNuevo = request.EstadoNuevo,
            Comentario = NullIfWhiteSpace(request.Comentario),
            FechaCambio = ahora
        });

        await dbContext.SaveChangesAsync(ct);
        return (await ObtenerOrdenPorIdInternoAsync(orden.OrdenServicioId, ct))!;
    }

    private async Task<OrdenServicioDto?> ObtenerOrdenPorIdInternoAsync(int ordenServicioId, CancellationToken ct)
    {
        var orden = await dbContext.OrdenesServicio
            .AsNoTracking()
            .AsSplitQuery()
            .Include(o => o.Cliente).ThenInclude(c => c.Persona)
            .Include(o => o.EquipoCliente).ThenInclude(e => e.TipoEquipo)
            .Include(o => o.EquipoCliente).ThenInclude(e => e.Marca)
            .Include(o => o.UsuarioReceptor).ThenInclude(u => u.Persona)
            .Include(o => o.UsuarioAsignado).ThenInclude(u => u.Persona)
            .Include(o => o.ChecklistRecepcion).ThenInclude(c => c.ItemChecklist)
            .Include(o => o.Detalles).ThenInclude(d => d.Concepto)
            .Include(o => o.HistorialEstados).ThenInclude(h => h.Usuario).ThenInclude(u => u.Persona)
            .FirstOrDefaultAsync(o => o.OrdenServicioId == ordenServicioId, ct);

        if (orden is null) return null;

        var totalConIgv = Math.Round(orden.Detalles.Sum(d => d.SubtotalLinea), 2, MidpointRounding.AwayFromZero);
        var subTotalGravado = Math.Round(totalConIgv / IgvFactor, 2, MidpointRounding.AwayFromZero);
        var igv18 = Math.Round(totalConIgv - subTotalGravado, 2, MidpointRounding.AwayFromZero);

        return new OrdenServicioDto(
            OrdenServicioId: orden.OrdenServicioId,
            CodigoOrden: orden.CodigoOrden,
            EstadoActual: orden.EstadoActual,
            Prioridad: orden.Prioridad,
            FechaIngreso: orden.FechaIngreso,
            FechaEstimadaEntrega: orden.FechaEstimadaEntrega,
            EsGarantiaTienda: orden.EsGarantiaTienda,
            FallaReportada: orden.FallaReportada,
            DiagnosticoTecnico: orden.DiagnosticoTecnico,
            AccesoriosEntregados: orden.AccesoriosEntregados,
            ClaveAccesoEquipo: orden.ClaveAccesoEquipo,
            Cliente: new ClienteResumenDto(
                orden.Cliente.ClienteId,
                orden.Cliente.Persona.TipoDocumento,
                orden.Cliente.Persona.NumeroDocumento,
                orden.Cliente.Persona.NombreCompleto,
                orden.Cliente.Persona.DireccionFiscal,
                orden.Cliente.Persona.Telefono,
                orden.Cliente.Persona.Correo),
            Equipo: new EquipoResumenDto(
                orden.EquipoCliente.EquipoClienteId,
                orden.EquipoCliente.TipoEquipo.Nombre,
                orden.EquipoCliente.Marca.Nombre,
                orden.EquipoCliente.Modelo,
                orden.EquipoCliente.NumeroSerie,
                orden.EquipoCliente.Color),
            ReceptorNombre: orden.UsuarioReceptor.Persona.NombreCompleto,
            TecnicoAsignadoNombre: orden.UsuarioAsignado.Persona.NombreCompleto,
            Checklist: orden.ChecklistRecepcion
                .OrderBy(c => c.ItemChecklistId)
                .Select(c => new ChecklistItemDto(c.ItemChecklistId, c.ItemChecklist.Descripcion, c.EstadoItem, c.Observacion))
                .ToList(),
            Detalles: orden.Detalles
                .OrderBy(d => d.DetalleId)
                .Select(d => new DetalleLineaDto(
                    d.DetalleId,
                    d.ConceptoId,
                    d.Concepto.Codigo,
                    d.Concepto.TipoConcepto,
                    d.Concepto.Descripcion,
                    d.Cantidad,
                    d.PrecioUnitario,
                    d.Descuento,
                    d.SubtotalLinea,
                    d.NotaDetalle))
                .ToList(),
            Historial: orden.HistorialEstados
                .OrderByDescending(h => h.FechaCambio)
                .Select(h => new HistorialEstadoDto(
                    h.HistorialId,
                    h.EstadoAnterior,
                    h.EstadoNuevo,
                    h.Usuario.Persona.NombreCompleto,
                    h.Comentario,
                    h.FechaCambio))
                .ToList(),
            Totales: new TotalesOrdenDto("PEN", subTotalGravado, igv18, totalConIgv));
    }

    private static string? NullIfWhiteSpace(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}
