using FluentValidation;
using Sorteo360.Events.Core.Ingest;
using Sorteo360.Events.Web.RaffleEndpoints;

namespace Sorteo360.Events.Web.Validators;

/// <summary>Valida paginación y etapa opcional del registro unificado de errores de ingesta.</summary>
public sealed class ListIngestErrorsRequestValidator : PagingRequestValidator<ListIngestErrorsRequest>
{
    public ListIngestErrorsRequestValidator()
    {
        RuleFor(x => x.Stage)
            .Must(stage => string.IsNullOrWhiteSpace(stage) || IngestErrorStage.IsValid(stage.Trim()))
            .WithMessage("La etapa debe ser registration, check_in o raffle_enrollment.");
    }
}
