using FluentValidation;
using SoporteTecnico.Api.Domain.Constants;
using SoporteTecnico.Api.Infrastructure.Services;

namespace SoporteTecnico.Api.Features.OrdenesServicio;

public sealed class CrearOrdenServicioValidator : AbstractValidator<CrearOrdenServicioRequest>
{
    public CrearOrdenServicioValidator()
    {
        RuleFor(x => x.Cliente).NotNull();
        When(x => x.Cliente is not null, () =>
        {
            RuleFor(x => x.Cliente.TipoDocumento)
                .Must(t => t is TiposDocumento.Dni or TiposDocumento.Ruc)
                .WithMessage("TipoDocumento debe ser 'DNI' o 'RUC'.");

            RuleFor(x => x.Cliente.NumeroDocumento)
                .NotEmpty()
                .Must(n => DocumentoIdentidadService.DeterminarTipoDocumento(n) is not null)
                .WithMessage("Número de documento inválido para DNI (8 dígitos) o RUC (11 dígitos).");

            RuleFor(x => x.Cliente)
                .Must(c => DocumentoIdentidadService.DeterminarTipoDocumento(c.NumeroDocumento) == c.TipoDocumento)
                .WithMessage("El número de documento no coincide con el tipo de documento indicado.");

            RuleFor(x => x.Cliente.Nombres)
                .NotEmpty()
                .MaximumLength(150);

            RuleFor(x => x.Cliente.ApellidoPaterno)
                .MaximumLength(80);

            RuleFor(x => x.Cliente.Correo)
                .EmailAddress()
                .MaximumLength(120)
                .When(x => !string.IsNullOrWhiteSpace(x.Cliente.Correo));

            RuleFor(x => x.Cliente.Telefono)
                .Must(t => TelefonosPeru.EsCelularValido(t))
                .WithMessage(TelefonosPeru.Mensaje)
                .When(x => !string.IsNullOrWhiteSpace(x.Cliente.Telefono));
        });

        RuleFor(x => x.Equipos)
            .NotEmpty()
            .WithMessage("Registre al menos un equipo.")
            .Must(e => e.Count <= 5)
            .WithMessage("Puede registrar hasta 5 equipos por orden.");

        RuleForEach(x => x.Equipos).ChildRules(equipo =>
        {
            equipo.RuleFor(e => e.TipoEquipoId).GreaterThan(0);
            equipo.RuleFor(e => e.MarcaId).GreaterThan(0);
            equipo.RuleFor(e => e.Modelo).NotEmpty().MaximumLength(100);
            equipo.RuleFor(e => e.NumeroSerie).MaximumLength(80);
            equipo.RuleFor(e => e.Color).MaximumLength(40);
            equipo.RuleFor(e => e.FallaReportada).NotEmpty().MaximumLength(500);
            equipo.RuleFor(e => e.DiagnosticoTecnico).MaximumLength(1000);
            equipo.RuleFor(e => e.AccesoriosEntregados).MaximumLength(300);
            equipo.RuleFor(e => e.ClaveAccesoEquipo).MaximumLength(100);

            equipo.RuleForEach(e => e.Checklist).ChildRules(item =>
            {
                item.RuleFor(i => i.ItemChecklistId).GreaterThan(0);
                item.RuleFor(i => i.EstadoItem)
                    .Must(e => EstadosChecklist.Todos.Contains(e))
                    .WithMessage("Estado de checklist inválido.");
                item.RuleFor(i => i.Observacion).MaximumLength(200);
            });
        });

        RuleFor(x => x.UsuarioReceptorId).GreaterThan(0);
        RuleFor(x => x.UsuarioAsignadoId).GreaterThan(0);

        RuleFor(x => x.Prioridad)
            .Must(p => PrioridadesOrden.Todas.Contains(p))
            .WithMessage("Prioridad inválida. Valores: BAJA, NORMAL, ALTA, URGENTE.");

        RuleFor(x => x.TipoIntervencion)
            .Must(t => string.IsNullOrWhiteSpace(t) || TiposIntervencion.Todos.Contains(t.Trim().ToUpperInvariant()))
            .WithMessage("Tipo de intervención inválido. Valores: MANTENIMIENTO, REPARACION, REPOTENCIACION, DIAGNOSTICO.");

        RuleForEach(x => x.Detalles).ChildRules(det =>
        {
            det.RuleFor(d => d.ConceptoId).GreaterThan(0);
            det.RuleFor(d => d.Cantidad).GreaterThan(0);
            det.RuleFor(d => d.PrecioUnitario).GreaterThanOrEqualTo(0);
            det.RuleFor(d => d.Descuento).GreaterThanOrEqualTo(0);
            det.RuleFor(d => d)
                .Must(d => d.Descuento <= d.Cantidad * d.PrecioUnitario)
                .WithMessage("El descuento no puede exceder el importe bruto de la línea.");
            det.RuleFor(d => d.NotaDetalle).MaximumLength(200);
        });
    }
}
