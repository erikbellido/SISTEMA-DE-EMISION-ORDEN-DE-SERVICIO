namespace SoporteTecnico.Api.Domain.Entities;

public sealed class TipoEquipo
{
    public int TipoEquipoId { get; set; }
    public string Nombre { get; set; } = string.Empty;
}

public sealed class Marca
{
    public int MarcaId { get; set; }
    public string Nombre { get; set; } = string.Empty;
}

public sealed class EquipoCliente
{
    public int EquipoClienteId { get; set; }
    public int ClienteId { get; set; }
    public int TipoEquipoId { get; set; }
    public int MarcaId { get; set; }
    public string Modelo { get; set; } = string.Empty;
    public string? NumeroSerie { get; set; }
    public string? Color { get; set; }
    public DateTime FechaRegistro { get; set; }

    public Cliente Cliente { get; set; } = null!;
    public TipoEquipo TipoEquipo { get; set; } = null!;
    public Marca Marca { get; set; } = null!;
    public ICollection<OrdenServicio> OrdenesServicio { get; set; } = [];
}

public sealed class OrdenServicio
{
    public int OrdenServicioId { get; set; }
    public string CodigoOrden { get; set; } = string.Empty;
    public string? TokenSeguimiento { get; set; }
    public int ClienteId { get; set; }
    public int EquipoClienteId { get; set; }
    public int UsuarioReceptorId { get; set; }
    public int UsuarioAsignadoId { get; set; }
    public string EstadoActual { get; set; } = "RECIBIDO";
    public string Prioridad { get; set; } = "NORMAL";
    public string TipoIntervencion { get; set; } = "REPARACION";
    public string FallaReportada { get; set; } = string.Empty;
    public string? DiagnosticoTecnico { get; set; }
    public string? AccesoriosEntregados { get; set; }
    public string? ClaveAccesoEquipo { get; set; }
    public DateTime FechaIngreso { get; set; }
    public DateTime? FechaEstimadaEntrega { get; set; }
    public DateTime? FechaEntregaReal { get; set; }
    public bool EsGarantiaTienda { get; set; }

    /// <summary>Control de concurrencia optimista: detecta ediciones simultáneas.</summary>
    public byte[] Version { get; set; } = [];

    public Cliente Cliente { get; set; } = null!;
    public EquipoCliente EquipoCliente { get; set; } = null!;
    public Usuario UsuarioReceptor { get; set; } = null!;
    public Usuario UsuarioAsignado { get; set; } = null!;
    public ICollection<OrdenServicioEquipo> Equipos { get; set; } = [];
    public ICollection<OrdenChecklistRecepcion> ChecklistRecepcion { get; set; } = [];
    public ICollection<HistorialEstadoOS> HistorialEstados { get; set; } = [];
    public ICollection<DetalleOrdenServicio> Detalles { get; set; } = [];
}

/// <summary>
/// Equipo recibido dentro de una orden. Una orden puede tener varios equipos, cada uno
/// con su propia falla, diagnóstico, accesorios, clave y checklist físico.
/// Los campos de equipo de <see cref="OrdenServicio"/> se conservan como espejo del
/// primer equipo por compatibilidad histórica.
/// </summary>
public sealed class OrdenServicioEquipo
{
    public int OrdenServicioEquipoId { get; set; }
    public int OrdenServicioId { get; set; }
    public int EquipoClienteId { get; set; }
    public int Posicion { get; set; } = 1;
    public string FallaReportada { get; set; } = string.Empty;
    public string? DiagnosticoTecnico { get; set; }
    public string? AccesoriosEntregados { get; set; }
    public string? ClaveAccesoEquipo { get; set; }
    public bool EsGarantiaTienda { get; set; }

    public OrdenServicio OrdenServicio { get; set; } = null!;
    public EquipoCliente EquipoCliente { get; set; } = null!;
    public ICollection<OrdenChecklistRecepcion> Checklist { get; set; } = [];
}

public sealed class ItemChecklist
{
    public int ItemChecklistId { get; set; }
    public string Descripcion { get; set; } = string.Empty;
    public bool Activo { get; set; } = true;
}

public sealed class OrdenChecklistRecepcion
{
    public int OrdenServicioEquipoId { get; set; }
    public int OrdenServicioId { get; set; }
    public int ItemChecklistId { get; set; }
    public string EstadoItem { get; set; } = "OK";
    public string? Observacion { get; set; }

    public OrdenServicioEquipo OrdenServicioEquipo { get; set; } = null!;
    public OrdenServicio OrdenServicio { get; set; } = null!;
    public ItemChecklist ItemChecklist { get; set; } = null!;
}

public sealed class HistorialEstadoOS
{
    public int HistorialId { get; set; }
    public int OrdenServicioId { get; set; }
    public int UsuarioId { get; set; }
    public string? EstadoAnterior { get; set; }
    public string EstadoNuevo { get; set; } = string.Empty;
    public string? Comentario { get; set; }
    public DateTime FechaCambio { get; set; }

    public OrdenServicio OrdenServicio { get; set; } = null!;
    public Usuario Usuario { get; set; } = null!;
}

public sealed class CatalogoConceptoServicio
{
    public int ConceptoId { get; set; }
    public string TipoConcepto { get; set; } = "SERVICIO";
    public string Codigo { get; set; } = string.Empty;
    public string Descripcion { get; set; } = string.Empty;
    public decimal PrecioBase { get; set; }
    public bool Activo { get; set; } = true;
}

public sealed class DetalleOrdenServicio
{
    public int DetalleId { get; set; }
    public int OrdenServicioId { get; set; }
    public int ConceptoId { get; set; }
    public int UsuarioRealizoId { get; set; }
    public decimal Cantidad { get; set; } = 1;
    public decimal PrecioUnitario { get; set; }
    public decimal Descuento { get; set; }
    public string? NotaDetalle { get; set; }
    public DateTime FechaRegistro { get; set; }

    public OrdenServicio OrdenServicio { get; set; } = null!;
    public CatalogoConceptoServicio Concepto { get; set; } = null!;
    public Usuario UsuarioRealizo { get; set; } = null!;

    public decimal SubtotalLinea => Math.Round((Cantidad * PrecioUnitario) - Descuento, 2, MidpointRounding.AwayFromZero);
}
