namespace SoporteTecnico.Api.Domain.Constants;

public static class TiposDocumento
{
    public const string Dni = "DNI";
    public const string Ruc = "RUC";
}

public static class OrigenesDatos
{
    public const string Reniec = "RENIEC";
    public const string Sunat = "SUNAT";
    public const string Manual = "MANUAL";
}

public static class EstadosOrdenServicio
{
    public const string Recibido = "RECIBIDO";
    public const string EnDiagnostico = "EN_DIAGNOSTICO";
    public const string EsperandoAprobacion = "ESPERANDO_APROBACION";
    public const string EnReparacion = "EN_REPARACION";
    public const string ListoParaEntrega = "LISTO_PARA_ENTREGA";
    public const string Entregado = "ENTREGADO";
    public const string Anulado = "ANULADO";

    public static readonly string[] Todos =
    [
        Recibido,
        EnDiagnostico,
        EsperandoAprobacion,
        EnReparacion,
        ListoParaEntrega,
        Entregado,
        Anulado
    ];

    private static readonly Dictionary<string, string[]> TransicionesPermitidas = new()
    {
        [Recibido] = [EnDiagnostico, Anulado],
        [EnDiagnostico] = [EsperandoAprobacion, EnReparacion, Anulado],
        [EsperandoAprobacion] = [EnReparacion, Anulado],
        [EnReparacion] = [ListoParaEntrega, EsperandoAprobacion, Anulado],
        [ListoParaEntrega] = [Entregado, EnReparacion],
        [Entregado] = [],
        [Anulado] = []
    };

    public static bool EsTransicionValida(string estadoActual, string estadoNuevo) =>
        TransicionesPermitidas.TryGetValue(estadoActual, out var permitidos) &&
        permitidos.Contains(estadoNuevo, StringComparer.Ordinal);
}

public static class PrioridadesOrden
{
    public const string Baja = "BAJA";
    public const string Normal = "NORMAL";
    public const string Alta = "ALTA";
    public const string Urgente = "URGENTE";

    public static readonly string[] Todas = [Baja, Normal, Alta, Urgente];
}

public static class EstadosChecklist
{
    public const string Ok = "OK";
    public const string Danado = "DANADO";
    public const string Faltante = "FALTANTE";
    public const string NoAplica = "NO_APLICA";

    public static readonly string[] Todos = [Ok, Danado, Faltante, NoAplica];
}

public static class TiposConcepto
{
    public const string Servicio = "SERVICIO";
    public const string Repuesto = "REPUESTO";
}
