using System.Security.Cryptography;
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
    Task<IReadOnlyList<OrdenServicioResumenDto>> ListarOrdenesAsync(
        string? estado, string? prioridad, string? buscar, CancellationToken ct = default);
    Task<OrdenServicioDto> CambiarEstadoAsync(
        int ordenServicioId, CambiarEstadoOrdenRequest request, bool esJefe, CancellationToken ct = default);
    Task<OrdenServicioDto> ActualizarOrdenAsync(
        int ordenServicioId, ActualizarOrdenRequest request, int usuarioId, bool esJefe, CancellationToken ct = default);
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

            // 2. Resolver los equipos recibidos (reutiliza por Número de Serie si existe)
            var equiposOrden = new List<OrdenServicioEquipo>();
            for (var indice = 0; indice < request.Equipos.Count; indice++)
            {
                var equipoRequest = request.Equipos[indice];
                var serie = NullIfWhiteSpace(equipoRequest.NumeroSerie);
                EquipoCliente? equipo = null;

                if (serie is not null)
                {
                    var existente = await dbContext.EquiposCliente
                        .AsNoTracking()
                        .FirstOrDefaultAsync(e => e.NumeroSerie == serie, ct);

                    // Una serie registrada a nombre de otro cliente es un dato
                    // sospechoso: se rechaza en vez de mezclar historiales.
                    if (existente is not null && existente.ClienteId != cliente.ClienteId)
                    {
                        throw new InvalidOperationException(
                            $"La serie {serie} ya está registrada a nombre de otro cliente. Verifique el número de serie.");
                    }

                    equipo = existente;
                }

                if (equipo is null)
                {
                    equipo = new EquipoCliente
                    {
                        ClienteId = cliente.ClienteId,
                        TipoEquipoId = equipoRequest.TipoEquipoId,
                        MarcaId = equipoRequest.MarcaId,
                        Modelo = equipoRequest.Modelo.Trim(),
                        NumeroSerie = serie,
                        Color = NullIfWhiteSpace(equipoRequest.Color),
                        FechaRegistro = ahora
                    };
                    dbContext.EquiposCliente.Add(equipo);
                    await dbContext.SaveChangesAsync(ct);
                }

                equiposOrden.Add(new OrdenServicioEquipo
                {
                    Posicion = indice + 1,
                    EquipoClienteId = equipo.EquipoClienteId,
                    FallaReportada = equipoRequest.FallaReportada.Trim(),
                    DiagnosticoTecnico = NullIfWhiteSpace(equipoRequest.DiagnosticoTecnico),
                    AccesoriosEntregados = NullIfWhiteSpace(equipoRequest.AccesoriosEntregados),
                    ClaveAccesoEquipo = NullIfWhiteSpace(equipoRequest.ClaveAccesoEquipo),
                    EsGarantiaTienda = equipoRequest.EsGarantiaTienda
                });
            }

            var equipoPrincipal = equiposOrden[0];

            // 3. Generar correlativo anual (reinicia cada enero: OS-2027-00001)
            var correlativo = await dbContext.ObtenerSiguienteCorrelativoAnualAsync(ahora.Year, ct);
            var codigoOrden = $"OS-{ahora.Year}-{correlativo:D5}";

            // 4. Registrar Orden de Servicio (token aleatorio para el seguimiento público por QR)
            var tokenSeguimiento = Convert.ToHexString(RandomNumberGenerator.GetBytes(6)).ToLowerInvariant();
            var orden = new OrdenServicio
            {
                CodigoOrden = codigoOrden,
                TokenSeguimiento = tokenSeguimiento,
                ClienteId = cliente.ClienteId,
                EquipoClienteId = equipoPrincipal.EquipoClienteId,
                UsuarioReceptorId = request.UsuarioReceptorId,
                UsuarioAsignadoId = request.UsuarioAsignadoId,
                EstadoActual = EstadosOrdenServicio.Recibido,
                Prioridad = request.Prioridad,
                TipoIntervencion = string.IsNullOrWhiteSpace(request.TipoIntervencion)
                    ? TiposIntervencion.Reparacion
                    : request.TipoIntervencion.Trim().ToUpperInvariant(),
                FallaReportada = equipoPrincipal.FallaReportada,
                DiagnosticoTecnico = equipoPrincipal.DiagnosticoTecnico,
                AccesoriosEntregados = equipoPrincipal.AccesoriosEntregados,
                ClaveAccesoEquipo = equipoPrincipal.ClaveAccesoEquipo,
                FechaIngreso = ahora,
                FechaEstimadaEntrega = request.FechaEstimadaEntrega,
                EsGarantiaTienda = equipoPrincipal.EsGarantiaTienda
            };

            // Los campos de equipo de la orden espejan al primer equipo; el detalle
            // completo de cada equipo vive en OrdenServicioEquipos.
            foreach (var equipoOrden in equiposOrden)
            {
                orden.Equipos.Add(equipoOrden);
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

            // 5. Checklist físico de cada equipo (requiere los IDs generados arriba)
            for (var indice = 0; indice < equiposOrden.Count; indice++)
            {
                var equipoRequest = request.Equipos[indice];
                foreach (var item in equipoRequest.Checklist.DistinctBy(c => c.ItemChecklistId))
                {
                    dbContext.OrdenesChecklistRecepcion.Add(new OrdenChecklistRecepcion
                    {
                        OrdenServicioId = orden.OrdenServicioId,
                        OrdenServicioEquipoId = equiposOrden[indice].OrdenServicioEquipoId,
                        ItemChecklistId = item.ItemChecklistId,
                        EstadoItem = item.EstadoItem,
                        Observacion = NullIfWhiteSpace(item.Observacion)
                    });
                }
            }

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

    public async Task<IReadOnlyList<OrdenServicioResumenDto>> ListarOrdenesAsync(
        string? estado,
        string? prioridad,
        string? buscar,
        CancellationToken ct = default)
    {
        var query = dbContext.OrdenesServicio.AsNoTracking();

        if (!string.IsNullOrWhiteSpace(estado))
        {
            query = query.Where(o => o.EstadoActual == estado.Trim());
        }

        if (!string.IsNullOrWhiteSpace(prioridad))
        {
            query = query.Where(o => o.Prioridad == prioridad.Trim());
        }

        if (!string.IsNullOrWhiteSpace(buscar))
        {
            var termino = buscar.Trim();
            query = query.Where(o =>
                o.CodigoOrden.Contains(termino) ||
                o.Cliente.Persona.NumeroDocumento.Contains(termino) ||
                o.Cliente.Persona.Nombres.Contains(termino) ||
                (o.Cliente.Persona.ApellidoPaterno != null && o.Cliente.Persona.ApellidoPaterno.Contains(termino)) ||
                (o.EquipoCliente.NumeroSerie != null && o.EquipoCliente.NumeroSerie.Contains(termino)) ||
                o.Equipos.Any(e => e.EquipoCliente.NumeroSerie != null && e.EquipoCliente.NumeroSerie.Contains(termino)));
        }

        return await query
            .OrderByDescending(o => o.FechaIngreso)
            .Take(300)
            .Select(o => new OrdenServicioResumenDto(
                o.OrdenServicioId,
                o.CodigoOrden,
                o.EstadoActual,
                o.Prioridad,
                o.FechaIngreso,
                o.FechaEstimadaEntrega,
                o.Cliente.Persona.Nombres + " " + (o.Cliente.Persona.ApellidoPaterno ?? ""),
                o.Cliente.Persona.TipoDocumento,
                o.Cliente.Persona.NumeroDocumento,
                o.EquipoCliente.TipoEquipo.Nombre + " " + o.EquipoCliente.Marca.Nombre + " " + o.EquipoCliente.Modelo,
                o.UsuarioAsignado.Persona.Nombres + " " + (o.UsuarioAsignado.Persona.ApellidoPaterno ?? ""),
                o.Detalles.Select(d => (decimal?)((d.Cantidad * d.PrecioUnitario) - d.Descuento)).Sum() ?? 0m,
                o.Equipos.Any(e => e.EsGarantiaTienda) || o.EsGarantiaTienda,
                o.UsuarioAsignadoId,
                o.UsuarioReceptorId,
                o.Equipos.Count()))
            .ToListAsync(ct);
    }

    public async Task<OrdenServicioDto> CambiarEstadoAsync(
        int ordenServicioId,
        CambiarEstadoOrdenRequest request,
        bool esJefe,
        CancellationToken ct = default)
    {
        var orden = await dbContext.OrdenesServicio
            .FirstOrDefaultAsync(o => o.OrdenServicioId == ordenServicioId, ct)
            ?? throw new KeyNotFoundException($"Orden de servicio {ordenServicioId} no encontrada.");

        if (!esJefe && orden.UsuarioAsignadoId != request.UsuarioId && orden.UsuarioReceptorId != request.UsuarioId)
        {
            throw new UnauthorizedAccessException(
                "Solo el técnico asignado o quien emitió la orden puede actualizar su estado.");
        }

        if (!EstadosOrdenServicio.EsTransicionValida(orden.EstadoActual, request.EstadoNuevo))
        {
            throw new InvalidOperationException(
                $"Transición de estado no permitida: {orden.EstadoActual} -> {request.EstadoNuevo}.");
        }

        if (request.EstadoNuevo == EstadosOrdenServicio.Anulado &&
            string.IsNullOrWhiteSpace(request.Comentario))
        {
            throw new InvalidOperationException(
                "Para anular una orden debe indicar el motivo en el comentario.");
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

        try
        {
            await dbContext.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            throw new InvalidOperationException(
                "La orden fue modificada por otro usuario mientras la editaba. Actualice e intente nuevamente.");
        }

        return (await ObtenerOrdenPorIdInternoAsync(orden.OrdenServicioId, ct))!;
    }

    /// <summary>
    /// Ajustes posteriores a la emisión: agregar conceptos al presupuesto, actualizar
    /// prioridad, fecha estimada y diagnósticos por equipo. No toca el estado ni el
    /// código de la orden y queda prohibido en órdenes entregadas o anuladas.
    /// </summary>
    public async Task<OrdenServicioDto> ActualizarOrdenAsync(
        int ordenServicioId,
        ActualizarOrdenRequest request,
        int usuarioId,
        bool esJefe,
        CancellationToken ct = default)
    {
        var orden = await dbContext.OrdenesServicio
            .Include(o => o.Detalles)
            .Include(o => o.Equipos)
            .FirstOrDefaultAsync(o => o.OrdenServicioId == ordenServicioId, ct)
            ?? throw new KeyNotFoundException($"Orden de servicio {ordenServicioId} no encontrada.");

        if (orden.EstadoActual == EstadosOrdenServicio.Entregado ||
            orden.EstadoActual == EstadosOrdenServicio.Anulado)
        {
            throw new InvalidOperationException(
                "No se puede editar una orden entregada o anulada.");
        }

        if (!esJefe && orden.UsuarioAsignadoId != usuarioId && orden.UsuarioReceptorId != usuarioId)
        {
            throw new UnauthorizedAccessException(
                "Solo el técnico asignado o quien emitió la orden puede editarla.");
        }

        if (!string.IsNullOrWhiteSpace(request.Prioridad))
        {
            var prioridad = request.Prioridad.Trim().ToUpperInvariant();
            if (!PrioridadesOrden.Todas.Contains(prioridad, StringComparer.Ordinal))
            {
                throw new InvalidOperationException($"Prioridad inválida: {request.Prioridad}.");
            }

            orden.Prioridad = prioridad;
        }

        if (request.FechaEstimadaEntrega.HasValue)
        {
            orden.FechaEstimadaEntrega = request.FechaEstimadaEntrega;
        }

        if (request.DetallesAgregar is { Count: > 0 })
        {
            foreach (var det in request.DetallesAgregar)
            {
                if (det.ConceptoId <= 0 || det.Cantidad <= 0 || det.PrecioUnitario < 0 || det.Descuento < 0)
                {
                    throw new InvalidOperationException(
                        "Revise las cantidades y precios de los conceptos agregados.");
                }

                orden.Detalles.Add(new DetalleOrdenServicio
                {
                    ConceptoId = det.ConceptoId,
                    UsuarioRealizoId = usuarioId,
                    Cantidad = det.Cantidad,
                    PrecioUnitario = det.PrecioUnitario,
                    Descuento = det.Descuento,
                    NotaDetalle = NullIfWhiteSpace(det.NotaDetalle),
                    FechaRegistro = DateTime.Now
                });
            }
        }

        if (request.Diagnosticos is { Count: > 0 })
        {
            foreach (var diagnostico in request.Diagnosticos)
            {
                var equipo = orden.Equipos.FirstOrDefault(
                    e => e.OrdenServicioEquipoId == diagnostico.OrdenServicioEquipoId);

                if (equipo is not null)
                {
                    equipo.DiagnosticoTecnico = NullIfWhiteSpace(diagnostico.DiagnosticoTecnico);
                }
            }
        }

        try
        {
            await dbContext.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            throw new InvalidOperationException(
                "La orden fue modificada por otro usuario mientras la editaba. Actualice e intente nuevamente.");
        }

        return (await ObtenerOrdenPorIdInternoAsync(ordenServicioId, ct))!;
    }

    private async Task<OrdenServicioDto?> ObtenerOrdenPorIdInternoAsync(int ordenServicioId, CancellationToken ct)
    {
        var orden = await dbContext.OrdenesServicio
            .AsNoTracking()
            .AsSplitQuery()
            .Include(o => o.Cliente).ThenInclude(c => c.Persona)
            .Include(o => o.EquipoCliente).ThenInclude(e => e.TipoEquipo)
            .Include(o => o.EquipoCliente).ThenInclude(e => e.Marca)
            .Include(o => o.Equipos).ThenInclude(e => e.EquipoCliente).ThenInclude(ec => ec.TipoEquipo)
            .Include(o => o.Equipos).ThenInclude(e => e.EquipoCliente).ThenInclude(ec => ec.Marca)
            .Include(o => o.Equipos).ThenInclude(e => e.Checklist).ThenInclude(c => c.ItemChecklist)
            .Include(o => o.UsuarioReceptor).ThenInclude(u => u.Persona)
            .Include(o => o.UsuarioAsignado).ThenInclude(u => u.Persona)
            .Include(o => o.Detalles).ThenInclude(d => d.Concepto)
            .Include(o => o.HistorialEstados).ThenInclude(h => h.Usuario).ThenInclude(u => u.Persona)
            .FirstOrDefaultAsync(o => o.OrdenServicioId == ordenServicioId, ct);

        if (orden is null) return null;

        var equipos = orden.Equipos
            .OrderBy(e => e.Posicion)
            .Select(e => new EquipoDetalleDto(
                e.OrdenServicioEquipoId,
                e.EquipoCliente.EquipoClienteId,
                e.EquipoCliente.TipoEquipo.Nombre,
                e.EquipoCliente.Marca.Nombre,
                e.EquipoCliente.Modelo,
                e.EquipoCliente.NumeroSerie,
                e.EquipoCliente.Color,
                e.FallaReportada,
                e.DiagnosticoTecnico,
                e.AccesoriosEntregados,
                e.ClaveAccesoEquipo,
                e.EsGarantiaTienda,
                e.Checklist
                    .OrderBy(c => c.ItemChecklistId)
                    .Select(c => new ChecklistItemDto(
                        c.ItemChecklistId,
                        c.ItemChecklist.Descripcion,
                        c.EstadoItem,
                        c.Observacion))
                    .ToList()))
            .ToList();

        var equipoPrincipal = equipos.FirstOrDefault();

        var totalConIgv = Math.Round(orden.Detalles.Sum(d => d.SubtotalLinea), 2, MidpointRounding.AwayFromZero);
        var subTotalGravado = Math.Round(totalConIgv / IgvFactor, 2, MidpointRounding.AwayFromZero);
        var igv18 = Math.Round(totalConIgv - subTotalGravado, 2, MidpointRounding.AwayFromZero);

        return new OrdenServicioDto(
            OrdenServicioId: orden.OrdenServicioId,
            CodigoOrden: orden.CodigoOrden,
            TokenSeguimiento: orden.TokenSeguimiento,
            EstadoActual: orden.EstadoActual,
            Prioridad: orden.Prioridad,
            TipoIntervencion: orden.TipoIntervencion,
            FechaIngreso: orden.FechaIngreso,
            FechaEstimadaEntrega: orden.FechaEstimadaEntrega,
            FechaEntregaReal: orden.FechaEntregaReal,
            EsGarantiaTienda: equipos.Count > 0
                ? equipos.Any(e => e.EsGarantiaTienda)
                : orden.EsGarantiaTienda,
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
            Equipo: equipoPrincipal is null
                ? new EquipoResumenDto(
                    orden.EquipoCliente.EquipoClienteId,
                    orden.EquipoCliente.TipoEquipo.Nombre,
                    orden.EquipoCliente.Marca.Nombre,
                    orden.EquipoCliente.Modelo,
                    orden.EquipoCliente.NumeroSerie,
                    orden.EquipoCliente.Color)
                : new EquipoResumenDto(
                    equipoPrincipal.EquipoClienteId,
                    equipoPrincipal.TipoEquipo,
                    equipoPrincipal.Marca,
                    equipoPrincipal.Modelo,
                    equipoPrincipal.NumeroSerie,
                    equipoPrincipal.Color),
            Equipos: equipos,
            ReceptorNombre: orden.UsuarioReceptor.Persona.NombreCompleto,
            TecnicoAsignadoNombre: orden.UsuarioAsignado.Persona.NombreCompleto,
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
