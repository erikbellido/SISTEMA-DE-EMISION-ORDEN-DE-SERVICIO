namespace SoporteTecnico.Api.Features.OrdenesServicio;

public sealed record ClienteOrdenRequest(
    string TipoDocumento,
    string NumeroDocumento,
    string Nombres,
    string? ApellidoPaterno,
    string? ApellidoMaterno,
    string? DireccionFiscal,
    string? Telefono,
    string? Correo,
    string OrigenDatos = "MANUAL"
);

public sealed record EquipoOrdenRequest(
    int TipoEquipoId,
    int MarcaId,
    string Modelo,
    string? NumeroSerie,
    string? Color
);

public sealed record ChecklistItemRequest(
    int ItemChecklistId,
    string EstadoItem,
    string? Observacion
);

public sealed record DetalleConceptoRequest(
    int ConceptoId,
    decimal Cantidad,
    decimal PrecioUnitario,
    decimal Descuento = 0m,
    string? NotaDetalle = null
);

public sealed record CrearOrdenServicioRequest(
    ClienteOrdenRequest Cliente,
    EquipoOrdenRequest Equipo,
    int UsuarioReceptorId,
    int UsuarioAsignadoId,
    string Prioridad,
    string FallaReportada,
    string? DiagnosticoTecnico,
    string? AccesoriosEntregados,
    string? ClaveAccesoEquipo,
    DateTime? FechaEstimadaEntrega,
    bool EsGarantiaTienda,
    IReadOnlyList<ChecklistItemRequest> Checklist,
    IReadOnlyList<DetalleConceptoRequest> Detalles
);

public sealed record CambiarEstadoOrdenRequest(
    int UsuarioId,
    string EstadoNuevo,
    string? Comentario
);

public sealed record ChecklistItemDto(
    int ItemChecklistId,
    string Descripcion,
    string EstadoItem,
    string? Observacion
);

public sealed record DetalleLineaDto(
    int DetalleId,
    int ConceptoId,
    string CodigoConcepto,
    string TipoConcepto,
    string Descripcion,
    decimal Cantidad,
    decimal PrecioUnitario,
    decimal Descuento,
    decimal SubtotalLinea,
    string? NotaDetalle
);

public sealed record HistorialEstadoDto(
    int HistorialId,
    string? EstadoAnterior,
    string EstadoNuevo,
    string UsuarioNombre,
    string? Comentario,
    DateTime FechaCambio
);

public sealed record TotalesOrdenDto(
    string Moneda,
    decimal SubTotalGravado,
    decimal Igv18,
    decimal TotalConIgv
);

public sealed record OrdenServicioDto(
    int OrdenServicioId,
    string CodigoOrden,
    string EstadoActual,
    string Prioridad,
    DateTime FechaIngreso,
    DateTime? FechaEstimadaEntrega,
    bool EsGarantiaTienda,
    string FallaReportada,
    string? DiagnosticoTecnico,
    string? AccesoriosEntregados,
    string? ClaveAccesoEquipo,
    ClienteResumenDto Cliente,
    EquipoResumenDto Equipo,
    string ReceptorNombre,
    string TecnicoAsignadoNombre,
    IReadOnlyList<ChecklistItemDto> Checklist,
    IReadOnlyList<DetalleLineaDto> Detalles,
    IReadOnlyList<HistorialEstadoDto> Historial,
    TotalesOrdenDto Totales
);

public sealed record ClienteResumenDto(
    int ClienteId,
    string TipoDocumento,
    string NumeroDocumento,
    string NombreCompleto,
    string? DireccionFiscal,
    string? Telefono,
    string? Correo
);

public sealed record EquipoResumenDto(
    int EquipoClienteId,
    string TipoEquipo,
    string Marca,
    string Modelo,
    string? NumeroSerie,
    string? Color
);

public sealed record CatalogosRecepcionDto(
    IReadOnlyList<CatalogoItemSimpleDto> TiposEquipo,
    IReadOnlyList<CatalogoItemSimpleDto> Marcas,
    IReadOnlyList<CatalogoItemSimpleDto> ItemsChecklist,
    IReadOnlyList<ConceptoCatalogoDto> Conceptos,
    IReadOnlyList<TecnicoResumenDto> Tecnicos
);

public sealed record CatalogoItemSimpleDto(int Id, string Nombre);

public sealed record ConceptoCatalogoDto(
    int ConceptoId,
    string TipoConcepto,
    string Codigo,
    string Descripcion,
    decimal PrecioBase
);

public sealed record TecnicoResumenDto(
    int UsuarioId,
    string NombreCompleto,
    string? Especialidad,
    string RolCodigo
);
