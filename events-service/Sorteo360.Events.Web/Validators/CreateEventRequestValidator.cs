using FluentValidation;
using Sorteo360.Events.Core.Events;
using Sorteo360.Events.Web.EventEndpoints;

namespace Sorteo360.Events.Web.Validators;

public sealed class CreateEventRequestValidator : AbstractValidator<CreateEventRequest>
{
    public CreateEventRequestValidator()
    {
        RuleFor(x => x.Type)
            .NotEmpty()
            .Must(t => EventType.All.Contains(t!))
            .WithMessage($"El type/tipo de evento debe ser uno de: {string.Join(", ", EventType.All)}.");

        RuleFor(x => x.Name)
            .NotEmpty();

        RuleFor(x => x.StartDate)
            .NotEqual(default(DateOnly));

        RuleFor(x => x.EndDate)
            .NotEqual(default(DateOnly))
            .GreaterThanOrEqualTo(x => x.StartDate)
            .WithMessage("La fecha de fin debe ser igual o posterior a la fecha de inicio.");

        // Un evento de un solo día no puede terminar antes de empezar.
        RuleFor(x => x.EndTime)
            .GreaterThan(x => x.StartTime)
            .When(x => x.StartDate == x.EndDate && x.StartTime is not null && x.EndTime is not null)
            .WithMessage("La hora de fin debe ser posterior a la de inicio.");

        RuleForEach(x => x.Modules)
            .Must(m => EventModule.All.Contains(m))
            .WithMessage($"Cada módulo del evento es uno de: {string.Join(", ", EventModule.All)}.");

        RuleFor(x => x.Language)
            .Must(l => AllowedLanguage.All.Contains(l!))
            .WithMessage($"El idioma debe ser uno de: {string.Join(", ", AllowedLanguage.All)}.")
            .When(x => x.Language is not null);

        RuleFor(x => x.Visibility)
            .Must(v => EventVisibility.All.Contains(v!))
            .WithMessage($"La visibilidad debe ser una de: {string.Join(", ", EventVisibility.All)}.")
            .When(x => x.Visibility is not null);

        RuleFor(x => x.SeatingLayout)
            .Must(l => SeatingLayout.All.Contains(l!))
            .WithMessage($"El montaje del salón debe ser uno de: {string.Join(", ", SeatingLayout.All)}.")
            .When(x => x.SeatingLayout is not null);

        RuleFor(x => x.ExternalUrl)
            .Must(url => Uri.TryCreate(url, UriKind.Absolute, out _))
            .WithMessage("El link del roadshow debe ser una URL válida.")
            .When(x => x.ExternalUrl is not null);

        RuleFor(x => x.InvitedCount)
            .GreaterThan(0)
            .When(x => x.InvitedCount is not null);
    }
}
