using Microsoft.AspNetCore.Mvc;
using Sorteo360.Events.Core.Database;
using Sorteo360.Events.Core.DTOs;
using Sorteo360.Events.Core.Trivia;
using Sorteo360.Events.Web.Auth;
using Sorteo360.Platform.Errors;
using Sorteo360.Platform.GlobalEndpoints;
using IResult = Microsoft.AspNetCore.Http.IResult;

namespace Sorteo360.Events.Web.RaffleEndpoints;

public sealed class TriviaEndpoints : IEndpoint
{
    public sealed record ImportTriviaRequest(
        IReadOnlyList<TriviaQuestion> Questions,
        IReadOnlyList<TriviaSubmission> Submissions,
        int? MinCorrect = null,
        bool ReplaceExisting = false);

    public sealed record ImportTriviaResponse(
        int TotalSubmissions,
        int QualifiedParticipants,
        int ImportedCount,
        int UpdatedCount);

    public static void AddServices(IServiceCollection services, IConfiguration configuration)
    {
    }

    public static void DefineEndpoints(IEndpointRouteBuilder app)
    {
        app.MapPost("v{version:apiVersion}/events/{eventId:guid}/raffle/participants/from-trivia", HandleImportTriviaAsync)
            .WithSummary("Importa participantes desde una trivia.")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .Produces(StatusCodes.Status200OK)
            .RequireAuthorization(AuthorizationPolicies.RafflesWrite)
            .WithTags("Raffles");
    }

    private static async Task<IResult> HandleImportTriviaAsync(
        Guid eventId,
        [FromBody] ImportTriviaRequest request,
        IRaffleParticipantRepository participants,
        TimeProvider clock,
        CancellationToken cancellationToken)
    {
        if (request.Questions is null || request.Questions.Count == 0)
        {
            return new BaseError(
                "Debe incluir al menos una pregunta de trivia.",
                "TRIVIA_QUESTIONS_REQUIRED",
                ErrorKind.Invalid).ToProblem();
        }

        var submissions = request.Submissions ?? [];
        var qualified = TriviaEvaluator.FilterWinners(request.Questions, submissions, request.MinCorrect);

        var inputs = qualified.Select((e, idx) => new RaffleParticipantInput(
            FullName: e.Submission.FullName.Trim(),
            Email: string.IsNullOrWhiteSpace(e.Submission.Email) ? null : e.Submission.Email.Trim().ToLowerInvariant(),
            Phone: e.Submission.Phone?.Trim(),
            Company: e.Submission.Company?.Trim(),
            Department: "Trivia",
            Location: $"{e.CorrectCount}/{e.TotalQuestions}",
            EmployeeCode: string.IsNullOrWhiteSpace(e.Submission.Email) ? $"trivia:{idx + 1}" : null,
            Tickets: 1)).ToList();

        var import = await participants.ImportAsync(
            eventId,
            inputs,
            replaceExisting: request.ReplaceExisting,
            markCheckedIn: true,
            source: "trivia",
            now: clock.GetUtcNow(),
            cancellationToken: cancellationToken);

        if (import.IsFailure)
            return import.Error.ToProblem();

        return Results.Ok(new ImportTriviaResponse(
            TotalSubmissions: submissions.Count,
            QualifiedParticipants: qualified.Count,
            ImportedCount: import.Value.Imported,
            UpdatedCount: import.Value.Updated));
    }
}
