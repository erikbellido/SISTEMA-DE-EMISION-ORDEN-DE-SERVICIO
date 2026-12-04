using System.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;
using SoporteTecnico.Api.Domain.Entities;

namespace SoporteTecnico.Api.Infrastructure.Persistence;

public sealed class SoporteTecnicoDbContext(DbContextOptions<SoporteTecnicoDbContext> options) : DbContext(options)
{
    public DbSet<Persona> Personas => Set<Persona>();
    public DbSet<Rol> Roles => Set<Rol>();
    public DbSet<Usuario> Usuarios => Set<Usuario>();
    public DbSet<Cliente> Clientes => Set<Cliente>();
    public DbSet<TipoEquipo> TiposEquipo => Set<TipoEquipo>();
    public DbSet<Marca> Marcas => Set<Marca>();
    public DbSet<EquipoCliente> EquiposCliente => Set<EquipoCliente>();
    public DbSet<OrdenServicio> OrdenesServicio => Set<OrdenServicio>();
    public DbSet<ItemChecklist> ItemsChecklist => Set<ItemChecklist>();
    public DbSet<OrdenChecklistRecepcion> OrdenesChecklistRecepcion => Set<OrdenChecklistRecepcion>();
    public DbSet<HistorialEstadoOS> HistorialEstadosOS => Set<HistorialEstadoOS>();
    public DbSet<CatalogoConceptoServicio> CatalogoConceptosServicio => Set<CatalogoConceptoServicio>();
    public DbSet<DetalleOrdenServicio> DetallesOrdenServicio => Set<DetalleOrdenServicio>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(SoporteTecnicoDbContext).Assembly);
    }

    /// <summary>
    /// Asigna de forma atómica el siguiente correlativo del año (tabla dbo.CorrelativosAnuales),
    /// de modo que la numeración reinicia cada enero (OS-2027-00001).
    /// El MERGE con HOLDLOCK evita duplicados aunque dos emisiones ocurran a la vez.
    /// </summary>
    public async Task<int> ObtenerSiguienteCorrelativoAnualAsync(int anio, CancellationToken ct = default)
    {
        var connection = Database.GetDbConnection();
        var abrimosConexion = connection.State != ConnectionState.Open;

        if (abrimosConexion)
        {
            await Database.OpenConnectionAsync(ct);
        }

        try
        {
            await using var command = connection.CreateCommand();
            command.CommandText = """
                MERGE dbo.CorrelativosAnuales WITH (HOLDLOCK) AS destino
                USING (SELECT @anio AS Anio) AS origen ON destino.Anio = origen.Anio
                WHEN MATCHED THEN UPDATE SET destino.UltimoNumero = destino.UltimoNumero + 1
                WHEN NOT MATCHED THEN INSERT (Anio, UltimoNumero) VALUES (origen.Anio, 1)
                OUTPUT INSERTED.UltimoNumero;
                """;
            command.Transaction = Database.CurrentTransaction?.GetDbTransaction();

            var parametro = command.CreateParameter();
            parametro.ParameterName = "@anio";
            parametro.Value = anio;
            command.Parameters.Add(parametro);

            var valor = await command.ExecuteScalarAsync(ct);
            return Convert.ToInt32(valor);
        }
        finally
        {
            if (abrimosConexion)
            {
                await Database.CloseConnectionAsync();
            }
        }
    }
}
