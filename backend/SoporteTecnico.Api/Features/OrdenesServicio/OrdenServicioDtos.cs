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
    string? Color,
    string FallaReportada,
    string? DiagnosticoTecnico,
    string? AccesoriosEntregados,
    string? ClaveAccesoEquipo,
    bool EsGarantiaTienda,
    IReadOnlyList<ChecklistItemRequest> Checklist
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
    IReadOnlyList<EquipoOrdenRequest> Equipos,
    int UsuarioReceptorId,
    int UsuarioAsignadoId,
    string Prioridad,
    string? TipoIntervencion,
    DateTime? FechaEstimadaEntrega,
    IReadOnlyList<DetalleConceptoRequest> Detalles
);

public sealed record CambiarEstadoOrdenRequest(
    int UsuarioId,
    string EstadoNuevo,
    string? Comentario
);

public sealed record DiagnosticoEquipoRequest(
    int OrdenServicioEquipoId,
    string? DiagnosticoTecnico
);

public sealed record ActualizarOrdenRequest(
    IReadOnlyList<DetalleConceptoRequest>? DetallesAgregar,
    IReadOnlyList<DiagnosticoEquipoRequest>? Diagnosticos,
    string? Prioridad,
    DateTime? FechaEstimadaEntrega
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
    string? TokenSeguimiento,
    string EstadoActual,
    string Prioridad,
    string TipoIntervencion,
    DateTime FechaIngreso,
    DateTime? FechaEstimadaEntrega,
    DateTime? FechaEntregaReal,
    bool EsGarantiaTienda,
    string FallaReportada,
    string? DiagnosticoTecnico,
    string? AccesoriosEntregados,
    string? ClaveAccesoEquipo,
    ClienteResumenDto Cliente,
    EquipoResumenDto Equipo,
    IReadOnlyList<EquipoDetalleDto> Equipos,
    string ReceptorNombre,
    string TecnicoAsignadoNombre,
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

public sealed record EquipoDetalleDto(
    int OrdenServicioEquipoId,
    int EquipoClienteId,
    string TipoEquipo,
    string Marca,
    string Modelo,
    string? NumeroSerie,
    string? Color,
    string FallaReportada,
    string? DiagnosticoTecnico,
    string? AccesoriosEntregados,
    string? ClaveAccesoEquipo,
    bool EsGarantiaTienda,
    IReadOnlyList<ChecklistItemDto> Checklist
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

public sealed record OrdenServicioResumenDto(
    int OrdenServicioId,
    string CodigoOrden,
    string EstadoActual,
    string Prioridad,
    DateTime FechaIngreso,
    DateTime? FechaEstimadaEntrega,
    string ClienteNombre,
    string ClienteTipoDocumento,
    string ClienteNumeroDocumento,
    string EquipoDescripcion,
    string TecnicoNombre,
    decimal TotalConIgv,
    bool EsGarantiaTienda,
    int UsuarioAsignadoId,
    int UsuarioReceptorId,
    int EquiposCantidad
);
