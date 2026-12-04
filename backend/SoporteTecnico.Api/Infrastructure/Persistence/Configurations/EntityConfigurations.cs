using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SoporteTecnico.Api.Domain.Entities;

namespace SoporteTecnico.Api.Infrastructure.Persistence.Configurations;

public sealed class PersonaConfiguration : IEntityTypeConfiguration<Persona>
{
    public void Configure(EntityTypeBuilder<Persona> builder)
    {
        builder.ToTable("Personas", "dbo");
        builder.HasKey(x => x.PersonaId);

        builder.Property(x => x.TipoDocumento).HasMaxLength(3).IsUnicode(false).IsRequired();
        builder.Property(x => x.NumeroDocumento).HasMaxLength(11).IsUnicode(false).IsRequired();
        builder.Property(x => x.Nombres).HasMaxLength(150).IsUnicode(false).IsRequired();
        builder.Property(x => x.ApellidoPaterno).HasMaxLength(80).IsUnicode(false);
        builder.Property(x => x.ApellidoMaterno).HasMaxLength(80).IsUnicode(false);
        builder.Property(x => x.DireccionFiscal).HasMaxLength(250).IsUnicode(false);
        builder.Property(x => x.Telefono).HasMaxLength(20).IsUnicode(false);
        builder.Property(x => x.Correo).HasMaxLength(120).IsUnicode(false);
        builder.Property(x => x.OrigenDatos).HasMaxLength(15).IsUnicode(false).IsRequired();
        builder.Property(x => x.FechaConsultaExterna).HasColumnType("datetime2(0)").HasDefaultValueSql("SYSDATETIME()");
        builder.Property(x => x.FechaRegistro).HasColumnType("datetime2(0)").HasDefaultValueSql("SYSDATETIME()");

        builder.HasIndex(x => x.NumeroDocumento).IsUnique().HasDatabaseName("UQ_Personas_NumeroDocumento");
        builder.Ignore(x => x.NombreCompleto);
    }
}

public sealed class RolConfiguration : IEntityTypeConfiguration<Rol>
{
    public void Configure(EntityTypeBuilder<Rol> builder)
    {
        builder.ToTable("Roles", "dbo");
        builder.HasKey(x => x.RolId);
        builder.Property(x => x.RolId).ValueGeneratedOnAdd();
        builder.Property(x => x.Codigo).HasMaxLength(30).IsUnicode(false).IsRequired();
        builder.Property(x => x.Nombre).HasMaxLength(60).IsUnicode(false).IsRequired();
        builder.Property(x => x.Descripcion).HasMaxLength(200).IsUnicode(false);
        builder.HasIndex(x => x.Codigo).IsUnique().HasDatabaseName("UQ_Roles_Codigo");
    }
}

public sealed class UsuarioConfiguration : IEntityTypeConfiguration<Usuario>
{
    public void Configure(EntityTypeBuilder<Usuario> builder)
    {
        builder.ToTable("Usuarios", "dbo");
        builder.HasKey(x => x.UsuarioId);

        builder.Property(x => x.NombreUsuario).HasMaxLength(50).IsUnicode(false).IsRequired();
        builder.Property(x => x.PasswordHash).HasMaxLength(255).IsUnicode(false).IsRequired();
        builder.Property(x => x.Especialidad).HasMaxLength(100).IsUnicode(false);
        builder.Property(x => x.Activo).HasDefaultValue(true);
        builder.Property(x => x.BloqueadoHasta).HasColumnType("datetime2(0)");
        builder.Property(x => x.UltimoAcceso).HasColumnType("datetime2(0)");
        builder.Property(x => x.FechaCreacion).HasColumnType("datetime2(0)").HasDefaultValueSql("SYSDATETIME()");

        builder.HasIndex(x => x.PersonaId).IsUnique();
        builder.HasIndex(x => x.NombreUsuario).IsUnique();

        builder.HasOne(x => x.Persona).WithOne(p => p.Usuario).HasForeignKey<Usuario>(x => x.PersonaId);
        builder.HasOne(x => x.Rol).WithMany(r => r.Usuarios).HasForeignKey(x => x.RolId);
        builder.HasOne(x => x.CreadoPorUsuario).WithMany().HasForeignKey(x => x.CreadoPorUsuarioId).OnDelete(DeleteBehavior.Restrict);
    }
}

public sealed class ClienteConfiguration : IEntityTypeConfiguration<Cliente>
{
    public void Configure(EntityTypeBuilder<Cliente> builder)
    {
        builder.ToTable("Clientes", "dbo");
        builder.HasKey(x => x.ClienteId);

        builder.Property(x => x.Observaciones).HasMaxLength(250).IsUnicode(false);
        builder.Property(x => x.Activo).HasDefaultValue(true);
        builder.Property(x => x.FechaAlta).HasColumnType("datetime2(0)").HasDefaultValueSql("SYSDATETIME()");

        builder.HasIndex(x => x.PersonaId).IsUnique();
        builder.HasOne(x => x.Persona).WithOne(p => p.Cliente).HasForeignKey<Cliente>(x => x.PersonaId);
    }
}

public sealed class TipoEquipoConfiguration : IEntityTypeConfiguration<TipoEquipo>
{
    public void Configure(EntityTypeBuilder<TipoEquipo> builder)
    {
        builder.ToTable("TiposEquipo", "dbo");
        builder.HasKey(x => x.TipoEquipoId);
        builder.Property(x => x.Nombre).HasMaxLength(60).IsUnicode(false).IsRequired();
        builder.HasIndex(x => x.Nombre).IsUnique();
    }
}

public sealed class MarcaConfiguration : IEntityTypeConfiguration<Marca>
{
    public void Configure(EntityTypeBuilder<Marca> builder)
    {
        builder.ToTable("Marcas", "dbo");
        builder.HasKey(x => x.MarcaId);
        builder.Property(x => x.Nombre).HasMaxLength(60).IsUnicode(false).IsRequired();
        builder.HasIndex(x => x.Nombre).IsUnique();
    }
}

public sealed class EquipoClienteConfiguration : IEntityTypeConfiguration<EquipoCliente>
{
    public void Configure(EntityTypeBuilder<EquipoCliente> builder)
    {
        builder.ToTable("EquiposCliente", "dbo");
        builder.HasKey(x => x.EquipoClienteId);

        builder.Property(x => x.Modelo).HasMaxLength(100).IsUnicode(false).IsRequired();
        builder.Property(x => x.NumeroSerie).HasMaxLength(80).IsUnicode(false);
        builder.Property(x => x.Color).HasMaxLength(40).IsUnicode(false);
        builder.Property(x => x.FechaRegistro).HasColumnType("datetime2(0)").HasDefaultValueSql("SYSDATETIME()");

        builder.HasIndex(x => x.NumeroSerie)
            .IsUnique()
            .HasDatabaseName("UX_EquiposCliente_NumeroSerie")
            .HasFilter("[NumeroSerie] IS NOT NULL");

        builder.HasOne(x => x.Cliente).WithMany(c => c.Equipos).HasForeignKey(x => x.ClienteId).OnDelete(DeleteBehavior.Restrict);
        builder.HasOne(x => x.TipoEquipo).WithMany().HasForeignKey(x => x.TipoEquipoId).OnDelete(DeleteBehavior.Restrict);
        builder.HasOne(x => x.Marca).WithMany().HasForeignKey(x => x.MarcaId).OnDelete(DeleteBehavior.Restrict);
    }
}

public sealed class OrdenServicioConfiguration : IEntityTypeConfiguration<OrdenServicio>
{
    public void Configure(EntityTypeBuilder<OrdenServicio> builder)
    {
        builder.ToTable("OrdenesServicio", "dbo");
        builder.HasKey(x => x.OrdenServicioId);

        builder.Property(x => x.CodigoOrden).HasMaxLength(20).IsUnicode(false).IsRequired();
        builder.Property(x => x.TokenSeguimiento).HasMaxLength(16).IsUnicode(false);
        builder.Property(x => x.EstadoActual).HasMaxLength(25).IsUnicode(false).IsRequired();
        builder.Property(x => x.Prioridad).HasMaxLength(15).IsUnicode(false).IsRequired();
        builder.Property(x => x.TipoIntervencion).HasMaxLength(20).IsUnicode(false).IsRequired();
        builder.Property(x => x.FallaReportada).HasMaxLength(500).IsUnicode(false).IsRequired();
        builder.Property(x => x.DiagnosticoTecnico).HasMaxLength(1000).IsUnicode(false);
        builder.Property(x => x.AccesoriosEntregados).HasMaxLength(300).IsUnicode(false);
        builder.Property(x => x.ClaveAccesoEquipo).HasMaxLength(100).IsUnicode(false);
        builder.Property(x => x.FechaIngreso).HasColumnType("datetime2(0)").HasDefaultValueSql("SYSDATETIME()");
        builder.Property(x => x.FechaEstimadaEntrega).HasColumnType("datetime2(0)");
        builder.Property(x => x.FechaEntregaReal).HasColumnType("datetime2(0)");
        builder.Property(x => x.Version).IsRowVersion();

        builder.HasIndex(x => x.CodigoOrden).IsUnique().HasDatabaseName("UQ_OS_CodigoOrden");
        builder.HasIndex(x => x.TokenSeguimiento)
            .IsUnique()
            .HasFilter("[TokenSeguimiento] IS NOT NULL")
            .HasDatabaseName("UX_OrdenesServicio_TokenSeguimiento");

        builder.HasOne(x => x.Cliente).WithMany(c => c.OrdenesServicio).HasForeignKey(x => x.ClienteId).OnDelete(DeleteBehavior.Restrict);
        builder.HasOne(x => x.EquipoCliente).WithMany(e => e.OrdenesServicio).HasForeignKey(x => x.EquipoClienteId).OnDelete(DeleteBehavior.Restrict);
        builder.HasOne(x => x.UsuarioReceptor).WithMany().HasForeignKey(x => x.UsuarioReceptorId).OnDelete(DeleteBehavior.Restrict);
        builder.HasOne(x => x.UsuarioAsignado).WithMany().HasForeignKey(x => x.UsuarioAsignadoId).OnDelete(DeleteBehavior.Restrict);
    }
}

public sealed class OrdenServicioEquipoConfiguration : IEntityTypeConfiguration<OrdenServicioEquipo>
{
    public void Configure(EntityTypeBuilder<OrdenServicioEquipo> builder)
    {
        builder.ToTable("OrdenServicioEquipos", "dbo");
        builder.HasKey(x => x.OrdenServicioEquipoId);

        builder.Property(x => x.FallaReportada).HasMaxLength(500).IsUnicode(false).IsRequired();
        builder.Property(x => x.DiagnosticoTecnico).HasMaxLength(1000).IsUnicode(false);
        builder.Property(x => x.AccesoriosEntregados).HasMaxLength(300).IsUnicode(false);
        builder.Property(x => x.ClaveAccesoEquipo).HasMaxLength(100).IsUnicode(false);
        builder.Property(x => x.Posicion).HasDefaultValue(1);

        builder.HasIndex(x => x.OrdenServicioId);

        builder.HasOne(x => x.OrdenServicio).WithMany(o => o.Equipos).HasForeignKey(x => x.OrdenServicioId);
        builder.HasOne(x => x.EquipoCliente).WithMany().HasForeignKey(x => x.EquipoClienteId).OnDelete(DeleteBehavior.Restrict);
    }
}

public sealed class ItemChecklistConfiguration : IEntityTypeConfiguration<ItemChecklist>
{
    public void Configure(EntityTypeBuilder<ItemChecklist> builder)
    {
        builder.ToTable("ItemsChecklist", "dbo");
        builder.HasKey(x => x.ItemChecklistId);
        builder.Property(x => x.Descripcion).HasMaxLength(100).IsUnicode(false).IsRequired();
        builder.Property(x => x.Activo).HasDefaultValue(true);
        builder.HasIndex(x => x.Descripcion).IsUnique();
    }
}

public sealed class OrdenChecklistRecepcionConfiguration : IEntityTypeConfiguration<OrdenChecklistRecepcion>
{
    public void Configure(EntityTypeBuilder<OrdenChecklistRecepcion> builder)
    {
        builder.ToTable("OrdenChecklistRecepcion", "dbo");
        builder.HasKey(x => new { x.OrdenServicioEquipoId, x.ItemChecklistId });

        builder.Property(x => x.EstadoItem).HasMaxLength(20).IsUnicode(false).IsRequired();
        builder.Property(x => x.Observacion).HasMaxLength(200).IsUnicode(false);

        builder.HasOne(x => x.OrdenServicioEquipo).WithMany(e => e.Checklist).HasForeignKey(x => x.OrdenServicioEquipoId);
        builder.HasOne(x => x.OrdenServicio).WithMany(o => o.ChecklistRecepcion).HasForeignKey(x => x.OrdenServicioId);
        builder.HasOne(x => x.ItemChecklist).WithMany().HasForeignKey(x => x.ItemChecklistId).OnDelete(DeleteBehavior.Restrict);
    }
}

public sealed class HistorialEstadoOSConfiguration : IEntityTypeConfiguration<HistorialEstadoOS>
{
    public void Configure(EntityTypeBuilder<HistorialEstadoOS> builder)
    {
        builder.ToTable("HistorialEstadosOS", "dbo");
        builder.HasKey(x => x.HistorialId);

        builder.Property(x => x.EstadoAnterior).HasMaxLength(25).IsUnicode(false);
        builder.Property(x => x.EstadoNuevo).HasMaxLength(25).IsUnicode(false).IsRequired();
        builder.Property(x => x.Comentario).HasMaxLength(500).IsUnicode(false);
        builder.Property(x => x.FechaCambio).HasColumnType("datetime2(0)").HasDefaultValueSql("SYSDATETIME()");

        builder.HasOne(x => x.OrdenServicio).WithMany(o => o.HistorialEstados).HasForeignKey(x => x.OrdenServicioId);
        builder.HasOne(x => x.Usuario).WithMany().HasForeignKey(x => x.UsuarioId).OnDelete(DeleteBehavior.Restrict);
    }
}

public sealed class CatalogoConceptoServicioConfiguration : IEntityTypeConfiguration<CatalogoConceptoServicio>
{
    public void Configure(EntityTypeBuilder<CatalogoConceptoServicio> builder)
    {
        builder.ToTable("CatalogoConceptosServicio", "dbo");
        builder.HasKey(x => x.ConceptoId);

        builder.Property(x => x.TipoConcepto).HasMaxLength(15).IsUnicode(false).IsRequired();
        builder.Property(x => x.Codigo).HasMaxLength(30).IsUnicode(false).IsRequired();
        builder.Property(x => x.Descripcion).HasMaxLength(150).IsUnicode(false).IsRequired();
        builder.Property(x => x.PrecioBase).HasColumnType("decimal(10,2)").IsRequired();
        builder.Property(x => x.Activo).HasDefaultValue(true);

        builder.HasIndex(x => x.Codigo).IsUnique();
    }
}

public sealed class DetalleOrdenServicioConfiguration : IEntityTypeConfiguration<DetalleOrdenServicio>
{
    public void Configure(EntityTypeBuilder<DetalleOrdenServicio> builder)
    {
        builder.ToTable("DetalleOrdenServicio", "dbo");
        builder.HasKey(x => x.DetalleId);

        builder.Property(x => x.Cantidad).HasColumnType("decimal(8,2)").IsRequired();
        builder.Property(x => x.PrecioUnitario).HasColumnType("decimal(10,2)").IsRequired();
        builder.Property(x => x.Descuento).HasColumnType("decimal(10,2)").IsRequired();
        builder.Property(x => x.NotaDetalle).HasMaxLength(200).IsUnicode(false);
        builder.Property(x => x.FechaRegistro).HasColumnType("datetime2(0)").HasDefaultValueSql("SYSDATETIME()");

        builder.Ignore(x => x.SubtotalLinea);

        builder.HasOne(x => x.OrdenServicio).WithMany(o => o.Detalles).HasForeignKey(x => x.OrdenServicioId);
        builder.HasOne(x => x.Concepto).WithMany().HasForeignKey(x => x.ConceptoId).OnDelete(DeleteBehavior.Restrict);
        builder.HasOne(x => x.UsuarioRealizo).WithMany().HasForeignKey(x => x.UsuarioRealizoId).OnDelete(DeleteBehavior.Restrict);
    }
}
