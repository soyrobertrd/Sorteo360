using System.Net;
using System.Net.Http.Json;
using Sorteo360.Events.Core.FeatureSwitches;
using Sorteo360.Events.Core.Raffles;
using Sorteo360.Events.Tests.Integration.Infrastructure;
using Sorteo360.Events.Web.FeatureSwitchEndpoints;
using Sorteo360.Events.Web.RaffleEndpoints;
using Shouldly;

namespace Sorteo360.Events.Tests.Integration.RaffleEndpoints;

/// <summary>
/// La puerta de verdad desde A4: el padrón del sorteo en Postgres (<c>RosterAttendanceSource</c>),
/// sin convocatorias ni CRM. Se importa el padrón por la API y se mira qué llega al bombo y con qué
/// <c>exclusionReason</c> lo muestra <c>GET …/participants</c>.
/// </summary>
public sealed class RosterAttendanceTests : IClassFixture<EventsApiDbFactory>
{
    private readonly HttpClient _client;
    private readonly RaffleTestApi _api;

    public RosterAttendanceTests(EventsApiDbFactory factory)
    {
        _client = factory.CreateClient();
        _api = new RaffleTestApi(factory, _client);
    }

    [Fact]
    public async Task GetAttendees_ReturnsOnlyTheCheckedIn_WhenTheRaffleRequiresCheckIn()
    {
        var eventId = await _api.CreateEventWithRaffleAsync();
        await ImportAsync(eventId, Person("ana@banreservas.example", checkedIn: true), Person("luis@banreservas.example", checkedIn: false));

        var attendees = await _api.GetAttendeesAsync(eventId);

        attendees.AttendanceStatus.ShouldBe(AttendanceStatus.Ok);
        attendees.CheckedIn.ShouldBe(1);
        attendees.Attendees.ShouldNotBeNull().Select(a => a.Email).ShouldBe(["ana@banreservas.example"]);
        (await ReasonsAsync(eventId)).ShouldBe(new SortedDictionary<string, string?>(StringComparer.Ordinal)
        {
            ["ana@banreservas.example"] = null,
            ["luis@banreservas.example"] = "not_checked_in",
        });
    }

    [Fact]
    public async Task GetAttendees_ReturnsTheWholeRoster_WhenCheckInIsNotRequired()
    {
        var eventId = await _api.CreateEventWithRaffleAsync();
        await ImportAsync(eventId, Person("ana@banreservas.example", checkedIn: true), Person("luis@banreservas.example", checkedIn: false));
        await _api.PatchRaffleAsync(eventId, RaffleTestApi.ReadyToCompleteUpdate() with { RequiresCheckIn = false });

        var attendees = await _api.GetAttendeesAsync(eventId);

        attendees.CheckedIn.ShouldBe(2);
        attendees.Qualified.ShouldBe(2);
        (await ReasonsAsync(eventId)).Values.ShouldAllBe(reason => reason == null);
    }

    [Fact]
    public async Task Start_FreezesOnlyTheCheckedInRoster_WhenTheRaffleRequiresCheckIn()
    {
        var eventId = await _api.CreateEventWithRaffleAsync();
        await ImportAsync(eventId, Person("ana@banreservas.example", checkedIn: true), Person("luis@banreservas.example", checkedIn: false));

        var response = await _api.StartAsync(eventId);

        response.StatusCode.ShouldBe(HttpStatusCode.OK, await response.Content.ReadAsStringAsync());
        (await _api.GetStoredAttendeesAsync(eventId)).Select(r => r.Email).ShouldBe(["ana@banreservas.example"]);
    }

    [Fact]
    public async Task Start_Returns409NoParticipants_WhenNobodyOnTheRosterCheckedIn()
    {
        var eventId = await _api.CreateEventWithRaffleAsync();
        await ImportAsync(eventId, Person("ana@banreservas.example", checkedIn: false));

        var response = await _api.StartAsync(eventId);

        await RaffleTestApi.ShouldBeProblemAsync(response, HttpStatusCode.Conflict, "RAFFLE_NO_PARTICIPANTS");
    }

    [Fact]
    public async Task GetParticipants_ShowsManuallyExcluded_WhenSomebodyIsTakenOutByHand()
    {
        var eventId = await _api.CreateEventWithRaffleAsync();
        await ImportAsync(eventId, Person("ana@banreservas.example", checkedIn: true), Person("luis@banreservas.example", checkedIn: true));
        (await _api.SetOverrideAsync(eventId, "ana@banreservas.example", AttendeeOverrideDecision.Excluded))
            .StatusCode.ShouldBe(HttpStatusCode.NoContent);

        (await ReasonsAsync(eventId))["ana@banreservas.example"].ShouldBe("manually_excluded");
        (await _api.GetAttendeesAsync(eventId)).Qualified.ShouldBe(1);
    }

    /// <summary>
    /// Después de un sorteo, el ganador queda en <c>already_won</c> y, con un premio por grupo, su
    /// compañero de departamento en <c>same_department</c>; quien no hizo check-in sigue en
    /// <c>not_checked_in</c>.
    /// </summary>
    [Fact]
    public async Task GetParticipants_ShowsAlreadyWonAndSameDepartment_WhenSomebodyWon()
    {
        var eventId = await _api.CreateEventWithRaffleAsync();
        await ImportAsync(eventId,
            Person("ana@banreservas.example", checkedIn: true, department: "Finanzas"),
            Person("beto@banreservas.example", checkedIn: true, department: "Finanzas"),
            Person("carla@banreservas.example", checkedIn: false, department: "Tecnología"));
        await _api.PatchRaffleAsync(eventId, RaffleTestApi.ReadyToCompleteUpdate() with { OnePrizePerCompany = true });
        var prize = (await _api.CreatePrizesAsync(eventId, await _api.CreateRoundAsync(eventId)))[0].Id;
        (await _api.StartAsync(eventId)).StatusCode.ShouldBe(HttpStatusCode.OK);

        var draw = await _api.DrawAsync(eventId, prize);

        draw.StatusCode.ShouldBe(HttpStatusCode.OK, await draw.Content.ReadAsStringAsync());
        var winner = (await _api.GetStoredDrawsAsync(eventId)).ShouldHaveSingleItem().WinnerIdentityKey;
        var colleague = winner == "ana@banreservas.example" ? "beto@banreservas.example" : "ana@banreservas.example";
        (await ReasonsAsync(eventId)).ShouldBe(new SortedDictionary<string, string?>(StringComparer.Ordinal)
        {
            [winner] = "already_won",
            [colleague] = "same_department",
            ["carla@banreservas.example"] = "not_checked_in",
        });
    }

    /// <summary>
    /// Sin correos inventados: quien trae solo su ID entra al padrón y al bombo con la clave
    /// <c>id:…</c>, puede ganar y sigue sin correo; la fila sin correo ni ID se rechaza e informa.
    /// </summary>
    [Fact]
    public async Task Import_LoadsIdOnlyAndEmailOnly_AndRejectsTheRowWithNeither()
    {
        var eventId = await _api.CreateEventWithRaffleAsync();

        var response = await _client.PostAsJsonAsync(
            $"{RaffleTestApi.RaffleUrl(eventId)}/participants/import",
            new ImportRaffleParticipantsHttpRequest(
                [
                    new(FullName: "Pedro Solo Id", EmployeeCode: "E-55", CheckedIn: true),
                    new(FullName: "Rosa Solo Correo", Email: "rosa@banreservas.example", CheckedIn: false),
                    new(FullName: "Nadie Sin Nada", CheckedIn: true),
                ],
                ReplaceExisting: true,
                Source: "excel"));

        response.StatusCode.ShouldBe(HttpStatusCode.OK, await response.Content.ReadAsStringAsync());
        var body = (await response.Content.ReadFromJsonAsync<ImportRaffleParticipantsHttpResponse>())!;
        body.Imported.ShouldBe(2);
        body.Participants.ShouldBeEmpty();
        body.Rejected.ShouldHaveSingleItem().ShouldBe(
            new Sorteo360.Events.Core.DTOs.RaffleParticipantImportRejection(3, "missing_email_and_id"));

        var paged = await _client.GetFromJsonAsync<Sorteo360.Events.Web.GlobalEndpoints.PagedResponse<RaffleParticipantDto>>(
            $"{RaffleTestApi.RaffleUrl(eventId)}/participants/paged?search=E-55");
        var pedro = paged.ShouldNotBeNull().Items.ShouldHaveSingleItem();
        pedro.EmployeeCode.ShouldBe("E-55");
        pedro.Email.ShouldBeNull();
        pedro.IdentityKey.ShouldBe("id:e-55");

        var masked = await _client.GetFromJsonAsync<Sorteo360.Events.Web.GlobalEndpoints.PagedResponse<RaffleParticipantDto>>(
            $"{RaffleTestApi.RaffleUrl(eventId)}/participants/paged?checkedIn=false&maskPii=true");
        var rosa = masked.ShouldNotBeNull().Items.ShouldHaveSingleItem();
        rosa.Email.ShouldBe("ro***@banreservas.example");

        var prize = (await _api.CreatePrizesAsync(eventId, await _api.CreateRoundAsync(eventId)))[0].Id;
        (await _api.StartAsync(eventId)).StatusCode.ShouldBe(HttpStatusCode.OK);
        var draw = await _api.DrawAsync(eventId, prize);

        draw.StatusCode.ShouldBe(HttpStatusCode.OK, await draw.Content.ReadAsStringAsync());
        (await _api.GetStoredDrawsAsync(eventId)).ShouldHaveSingleItem().WinnerIdentityKey.ShouldBe("id:e-55");
        (await _api.GetAttendeesAsync(eventId)).Attendees.ShouldNotBeNull().ShouldHaveSingleItem().Email.ShouldBeNull();
    }

    /// <summary>
    /// Las opciones de sorteo sobre la base de verdad: el departamento llega del padrón al bombo
    /// congelado, la ronda segmentada solo sortea a su segmento y el premio grupal deja el grupo escrito.
    /// </summary>
    [Fact]
    public async Task Draw_UsesTheRosterDepartment_ForASegmentedRoundAndAGroupPrize()
    {
        var eventId = await _api.CreateEventWithRaffleAsync();
        await ImportAsync(eventId,
            Person("ana@banreservas.example", checkedIn: true, department: "Finanzas"),
            Person("beto@banreservas.example", checkedIn: true, department: "Tecnología"),
            Person("carla@banreservas.example", checkedIn: true, department: "Tecnología"));
        await _api.PatchRaffleAsync(eventId, RaffleTestApi.ReadyToCompleteUpdate() with
        {
            SegmentedRounds = true,
            GroupPrizes = true,
            AlternatesPerPrize = 1,
        });
        var round = await _client.PostAsJsonAsync(RaffleTestApi.RoundsUrl(eventId), new CreateRaffleRoundRequest
        {
            Name = "Solo Finanzas",
            SegmentField = RaffleGroupField.Department,
            SegmentValue = "finanzas",
        });
        round.StatusCode.ShouldBe(HttpStatusCode.Created, await round.Content.ReadAsStringAsync());
        var segmented = (await _api.CreatePrizesAsync(eventId, await round.Content.ReadFromJsonAsync<Guid>()))[0].Id;
        var group = await _client.PostAsJsonAsync(RaffleTestApi.PrizesUrl(eventId), new CreatePrizesRequest
        {
            RoundId = await _api.CreateRoundAsync(eventId, "Grupal"),
            Name = "Cena para el equipo",
            Quantity = 1,
            GroupField = RaffleGroupField.Department,
        });
        group.StatusCode.ShouldBe(HttpStatusCode.Created, await group.Content.ReadAsStringAsync());
        var groupPrize = (await group.Content.ReadFromJsonAsync<List<PrizeResponse>>())![0].Id;
        (await _api.StartAsync(eventId)).StatusCode.ShouldBe(HttpStatusCode.OK);

        var first = await _api.DrawAsync(eventId, segmented);
        var second = await _api.DrawAsync(eventId, groupPrize);

        first.StatusCode.ShouldBe(HttpStatusCode.OK, await first.Content.ReadAsStringAsync());
        second.StatusCode.ShouldBe(HttpStatusCode.OK, await second.Content.ReadAsStringAsync());
        var segmentDraw = (await first.Content.ReadFromJsonAsync<PrizeResponse>())!.Draws.ShouldHaveSingleItem();
        segmentDraw.WinnerName.ShouldStartWith("ana");
        segmentDraw.EligiblePoolSize.ShouldBe(1);
        // Ana ya ganó: el único grupo que queda con gente elegible es Tecnología.
        var groupDraw = (await second.Content.ReadFromJsonAsync<PrizeResponse>())!.Draws.ShouldHaveSingleItem();
        groupDraw.WinnerGroup.ShouldBe("Tecnología");
        groupDraw.AlternateNames.ShouldHaveSingleItem().ShouldNotStartWith(groupDraw.WinnerName);
    }

    [Fact]
    public async Task EarlyBird_NeedsItsSwitch_ThenKeepsOnlyOrDoublesThePunctual()
    {
        var eventId = await _api.CreateEventWithRaffleAsync();
        await ImportAsync(eventId, Person("ana@banreservas.example", checkedIn: true), Person("luis@banreservas.example", checkedIn: false));
        var update = RaffleTestApi.ReadyToCompleteUpdate() with
        {
            RequiresCheckIn = false,
            EarlyBirdMode = RaffleEarlyBird.Only,
            EarlyBirdUntil = DateTimeOffset.UtcNow.AddHours(1),
        };

        var off = await _client.PatchAsJsonAsync(RaffleTestApi.RaffleUrl(eventId), update);
        await RaffleTestApi.ShouldBeProblemAsync(off, HttpStatusCode.Forbidden, "FEATURE_DISABLED");
        (await _client.PutAsJsonAsync(
            $"/v1/feature-switches/{FeatureSwitchSetting.EarlyBirdKey}", new SetFeatureSwitchHttpRequest(true)))
            .StatusCode.ShouldBe(HttpStatusCode.OK);

        await _api.PatchRaffleAsync(eventId, update);
        (await _api.GetAttendeesAsync(eventId)).Qualified.ShouldBe(1);

        await _api.PatchRaffleAsync(eventId, update with { EarlyBirdUntil = DateTimeOffset.UtcNow.AddHours(-1) });
        // Iniciar lee la puerta en vivo (la vista previa del borrador puede ir 30 s atrás).
        await RaffleTestApi.ShouldBeProblemAsync(await _api.StartAsync(eventId), HttpStatusCode.Conflict, "RAFFLE_NO_PARTICIPANTS");

        await _api.PatchRaffleAsync(eventId, update with { EarlyBirdMode = RaffleEarlyBird.Double });
        var prize = (await _api.CreatePrizesAsync(eventId, await _api.CreateRoundAsync(eventId)))[0].Id;
        (await _api.StartAsync(eventId)).StatusCode.ShouldBe(HttpStatusCode.OK);
        var draw = await _api.DrawAsync(eventId, prize);

        draw.StatusCode.ShouldBe(HttpStatusCode.OK, await draw.Content.ReadAsStringAsync());
        var result = (await draw.Content.ReadFromJsonAsync<PrizeResponse>())!.Draws.ShouldHaveSingleItem();
        result.EligiblePoolSize.ShouldBe(2);
        result.PoolTickets.ShouldBe(3);

        // Con la lista congelada, la regla ya no se cambia.
        var late = await _client.PatchAsJsonAsync(RaffleTestApi.RaffleUrl(eventId), update);
        await RaffleTestApi.ShouldBeProblemAsync(late, HttpStatusCode.Conflict, "RAFFLE_NOT_DRAFT");
    }

    private static RaffleParticipantInputDto Person(string email, bool checkedIn, string department = "Operaciones") =>
        new(FullName: email.Split('@')[0], Email: email, Department: department, EmployeeCode: email.Split('@')[0], CheckedIn: checkedIn);

    private async Task ImportAsync(Guid eventId, params RaffleParticipantInputDto[] people)
    {
        var response = await _client.PostAsJsonAsync(
            $"{RaffleTestApi.RaffleUrl(eventId)}/participants/import",
            new ImportRaffleParticipantsHttpRequest(people, ReplaceExisting: true, Source: "excel"));
        response.StatusCode.ShouldBe(HttpStatusCode.OK, await response.Content.ReadAsStringAsync());
    }

    /// <summary>Ordenado por correo: el padrón no promete orden y la comparación sí lo mira.</summary>
    private async Task<SortedDictionary<string, string?>> ReasonsAsync(Guid eventId) =>
        new((await _client.GetFromJsonAsync<List<RaffleParticipantDto>>($"{RaffleTestApi.RaffleUrl(eventId)}/participants"))!
            .ToDictionary(p => p.IdentityKey, p => p.ExclusionReason), StringComparer.Ordinal);
}
