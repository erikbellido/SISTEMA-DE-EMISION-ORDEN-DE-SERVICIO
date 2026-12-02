using Microsoft.EntityFrameworkCore;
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

        modelBuilder.HasSequence<int>("SeqOrdenServicioNumero", "dbo")
            .StartsAt(1)
            .IncrementsBy(1);

        modelBuilder.ApplyConfigurationsFromAssembly(typeof(SoporteTecnicoDbContext).Assembly);
    }

    /// <summary>
    /// Obtiene de forma atómica el siguiente correlativo desde la secuencia SQL Server.
    /// </summary>
    public async Task<int> ObtenerSiguienteCorrelativoOrdenAsync(CancellationToken ct = default)
    {
        var result = await Database
            .SqlQueryRaw<int>("SELECT NEXT VALUE FOR dbo.SeqOrdenServicioNumero AS [Value]")
            .SingleAsync(ct);

        return result;
    }
}
