using FluentValidation;
using Sorteo360.Events.Core.Raffles;
using Sorteo360.Events.Web.RaffleEndpoints;

namespace Sorteo360.Events.Web.Validators;

public sealed class UpdateRaffleRoundRequestValidator : AbstractValidator<UpdateRaffleRoundRequest>
{
    private const int NameMaxLength = 200;
    private const int DescriptionMaxLength = 1000;

    public UpdateRaffleRoundRequestValidator()
    {
        RuleFor(x => x.Name)
            .NotEmpty()
            .WithMessage("El nombre de la ronda es obligatorio.")
            .MaximumLength(NameMaxLength)
            .WithMessage($"El nombre de la ronda no puede superar {NameMaxLength} caracteres.");

        RuleFor(x => x.Description)
            .MaximumLength(DescriptionMaxLength)
            .WithMessage($"La descripción de la ronda no puede superar {DescriptionMaxLength} caracteres.");

        RuleFor(x => x.SegmentField)
            .Must(v => v is null || RaffleGroupField.All.Contains(v))
            .WithMessage("El segmento debe ser 'department', 'location' o 'company'.");

        RuleFor(x => x.SegmentValue)
            .NotEmpty()
            .WithMessage("El valor del segmento es obligatorio cuando la ronda tiene segmento.")
            .MaximumLength(NameMaxLength)
            .WithMessage($"El valor del segmento no puede superar {NameMaxLength} caracteres.")
            .When(x => x.SegmentField is not null);
    }
}
