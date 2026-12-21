using System.Text.Json;
using Asp.Versioning;
using Microsoft.AspNetCore.Mvc;
using Sorteo360.Convocatorias.Core.Database;
using Sorteo360.Convocatorias.Core.Errors;
using Sorteo360.Convocatorias.Core.Registrations;
using Sorteo360.Convocatorias.Web.Auth;
using Sorteo360.Convocatorias.Web.Routing;
using Sorteo360.Platform.Errors;
using Sorteo360.Platform.GlobalEndpoints;

namespace Sorteo360.Convocatorias.Web.PublicEndpoints;

public sealed record UpsertRegistrationFormSchemaRequest
{
    public string ParticipantType { get; init; } = RegistrationFormValidator.DefaultParticipantType;
    public bool IsActive { get; init; } = true;
    public IReadOnlyList<RegistrationFormField> Fields { get; init; } = [];
}

public sealed record RegistrationFormSchemaResponse
{
    public Guid Id { get; init; }
    public Guid EventId { get; init; }
    public required string ParticipantType { get; init; }
    public int Version { get; init; }
    public bool IsActive { get; init; }
    public required IReadOnlyList<RegistrationFormField> Fields { get; init; }
    public DateTimeOffset UpdatedAt { get; init; }
}

/// <summary>
/// Endpoints de esquema de formulario dinámico por evento y tipo de participante (Fase 2, §1).
/// - Autenticados: <c>GET/PUT /v1/convocatorias/events/{eventId}/form-schema</c>
/// - Público: <c>GET /v1/public/events/{eventId}/form-schema</c>
/// </summary>
public sealed class RegistrationFormSchemaEndpoints : IEndpoint
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    public static void AddServices(IServiceCollection services, IConfiguration configuration) { }

    public static void DefineEndpoints(IEndpointRouteBuilder app)
    {
        var versionSet = app.NewApiVersionSet()
            .HasApiVersion(new ApiVersion(1))
            .ReportApiVersions()
            .Build();

        var internalGroup = app.MapGroup($"{ApiRoutes.InternalPrefix}/events/{{eventId:guid}}/form-schema")
            .WithApiVersionSet(versionSet)
            .WithTags("Registrations")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status500InternalServerError);

        internalGroup.MapGet("", GetInternal)
            .MapToApiVersion(1)
            .RequireAuthorization(AuthorizationPolicies.ConvocatoriasRead)
            .WithName("GetRegistrationFormSchema")
            .Produces<RegistrationFormSchemaResponse>(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status404NotFound);

        internalGroup.MapPut("", PutInternal)
            .MapToApiVersion(1)
            .RequireAuthorization(AuthorizationPolicies.CampaignsWrite)
            .WithName("UpsertRegistrationFormSchema")
            .Produces<RegistrationFormSchemaResponse>(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status400BadRequest);

        var publicGroup = app.MapGroup($"{ApiRoutes.PublicPrefix}/events/{{eventId:guid}}/form-schema")
            .WithApiVersionSet(versionSet)
            .WithTags("Public")
            .AllowAnonymous()
            .ProducesProblem(StatusCodes.Status429TooManyRequests)
            .ProducesProblem(StatusCodes.Status500InternalServerError);

        publicGroup.MapGet("", GetPublic)
            .MapToApiVersion(1)
            .WithName("GetPublicRegistrationFormSchema")
            .Produces<RegistrationFormSchemaResponse>(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status404NotFound);
    }

    private static async Task<IResult> GetInternal(
        [FromRoute] Guid eventId,
        [FromQuery] string? participantType,
        [FromServices] IRegistrationFormSchemaRepository schemas,
        CancellationToken cancellationToken)
    {
        var type = string.IsNullOrWhiteSpace(participantType)
            ? RegistrationFormValidator.DefaultParticipantType
            : participantType;

        var result = await schemas.GetActiveAsync(eventId, type, cancellationToken);
        if (result.IsFailure)
            return result.Error.ToProblem();

        if (result.Value.HasNoValue)
            return Results.NotFound();

        return Results.Ok(ToResponse(result.Value.Value));
    }

    private static async Task<IResult> GetPublic(
        [FromRoute] Guid eventId,
        [FromQuery] string? participantType,
        [FromServices] IRegistrationFormSchemaRepository schemas,
        CancellationToken cancellationToken)
    {
        var type = string.IsNullOrWhiteSpace(participantType)
            ? RegistrationFormValidator.DefaultParticipantType
            : participantType;

        var result = await schemas.GetActiveForPublicAsync(eventId, type, cancellationToken);
        if (result.IsFailure)
            return result.Error.ToProblem();

        if (result.Value.HasNoValue)
            return Results.NotFound();

        return Results.Ok(ToResponse(result.Value.Value));
    }

    private static async Task<IResult> PutInternal(
        [FromRoute] Guid eventId,
        [FromBody] UpsertRegistrationFormSchemaRequest request,
        [FromServices] IRegistrationFormSchemaRepository schemas,
        CancellationToken cancellationToken)
    {
        if (request.Fields is null)
            return new FormValidationError("FORM_FIELD_INVALID", "fields", "Fields array is required.").ToProblem();

        var seenKeys = new HashSet<string>(StringComparer.Ordinal);
        foreach (var field in request.Fields)
        {
            if (string.IsNullOrWhiteSpace(field.Key))
                return new FormValidationError("FORM_FIELD_INVALID", "key", "Field key is required.").ToProblem();

            if (!seenKeys.Add(field.Key))
                return new FormValidationError("FORM_FIELD_INVALID", field.Key, $"Duplicate field key '{field.Key}'.").ToProblem();

            // Profundidad 1: un campo condicional solo puede depender de un campo anterior.
            if (field.VisibleWhen is { } cond && !seenKeys.Contains(cond.Field))
            {
                return new FormValidationError(
                    "FORM_FIELD_INVALID",
                    field.Key,
                    $"Condition references unknown or forward field '{cond.Field}'.").ToProblem();
            }
        }

        var fieldsJson = JsonSerializer.Serialize(request.Fields, JsonOptions);
        var result = await schemas.UpsertAsync(
            eventId,
            request.ParticipantType,
            fieldsJson,
            request.IsActive,
            cancellationToken);

        return result.IsFailure
            ? result.Error.ToProblem()
            : Results.Ok(ToResponse(result.Value));
    }

    private static RegistrationFormSchemaResponse ToResponse(RegistrationFormSchema schema) => new()
    {
        Id = schema.Id,
        EventId = schema.EventId,
        ParticipantType = schema.ParticipantType,
        Version = schema.Version,
        IsActive = schema.IsActive,
        Fields = JsonSerializer.Deserialize<List<RegistrationFormField>>(schema.FieldsJson, JsonOptions) ?? [],
        UpdatedAt = schema.UpdatedAt,
    };
}
