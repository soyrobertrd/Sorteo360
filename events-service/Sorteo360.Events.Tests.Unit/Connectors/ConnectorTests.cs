using System.Net;
using CSharpFunctionalExtensions;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging.Abstractions;
using NSubstitute;
using Shouldly;
using Sorteo360.Events.Core.Connectors;
using Sorteo360.Events.Core.Database;
using Sorteo360.Events.Core.Doors;
using Sorteo360.Events.Infrastructure.Connectors;
using Sorteo360.Events.Tests.Unit.Shared;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Events.Tests.Unit.Connectors;

public sealed class ConnectorTests
{
    private static readonly ConnectorMapping Mapping = new("data.people", "nombre", "correo", "id", "area", null, null);

    [Fact]
    public void Parse_ReadsJsonAtTheListPath()
    {
        var body = """{"data":{"people":[{"nombre":"Ana","correo":"a@x.do","id":12,"area":"TI"},{"correo":"sin@nombre.do"}]}}""";

        var people = ConnectorParsing.Parse(body, "application/json", Mapping);

        people.Count.ShouldBe(1);
        people[0].FullName.ShouldBe("Ana");
        people[0].EmployeeCode.ShouldBe("12");
        people[0].Department.ShouldBe("TI");
    }

    [Fact]
    public void Parse_ReadsCsvWithSemicolonsAndQuotes()
    {
        var body = "nombre;correo;id\n\"Pérez; Ana\";a@x.do;001\r\nLuis;;002\n";

        var people = ConnectorParsing.Parse(body, "text/csv", Mapping with { ListPath = null });

        people.Select(p => p.FullName).ShouldBe(["Pérez; Ana", "Luis"]);
        people[1].Email.ShouldBeNull();
    }

    [Theory]
    [InlineData("lookup", "http://x.do/{id}", false)]
    [InlineData("lookup", "https://x.do/personas", false)]
    [InlineData("lookup", "https://x.do/personas/{id}", true)]
    [InlineData("roster_url", "https://x.do/lista.csv", true)]
    [InlineData("otra", "https://x.do/lista.csv", false)]
    public void Validate_RequiresHttpsAndTheIdPlaceholderForLookups(string kind, string url, bool ok)
    {
        ConnectorService.Validate(kind, new ConnectorInput(url, "none", null, null, Mapping, null)).IsSuccess.ShouldBe(ok);
    }

    [Theory]
    [InlineData("127.0.0.1", false)]
    [InlineData("10.1.2.3", false)]
    [InlineData("172.20.0.5", false)]
    [InlineData("192.168.1.1", false)]
    [InlineData("169.254.169.254", false)]
    [InlineData("::1", false)]
    [InlineData("fe80::1", false)]
    [InlineData("::ffff:10.0.0.1", false)]
    [InlineData("8.8.8.8", true)]
    public void IsPublic_RejectsInternalAddresses(string ip, bool expected)
    {
        ConnectorHttp.IsPublic(IPAddress.Parse(ip)).ShouldBe(expected);
    }

    [Fact]
    public void SecretBox_RoundTripsAndRefusesWithoutKey()
    {
        var key = Convert.ToBase64String(new byte[32]);
        var box = new SecretBox(new ConfigurationBuilder().AddInMemoryCollection(
            new Dictionary<string, string?> { ["Connectors:SecretKey"] = key }).Build());

        var encrypted = box.Encrypt("clave-secreta");

        encrypted.ShouldNotContain("clave");
        box.Decrypt(encrypted).ShouldBe("clave-secreta");
        new SecretBox(new ConfigurationBuilder().Build()).Available.ShouldBeFalse();
    }

    [Fact]
    public async Task DoorCheckIn_AsksTheClientSystem_WhenTheCodeIsNotInTheList()
    {
        var eventId = Guid.NewGuid();
        var repository = Substitute.For<IDoorRepository>();
        var lookup = Substitute.For<IDoorLookup>();
        repository.RosterOfAsync(eventId, Arg.Any<CancellationToken>())
            .Returns(Result.Success<Maybe<Guid>, BaseError>(Maybe.From(eventId)));
        var person = new DoorPerson(Guid.NewGuid(), "Ana", "77", null, false, null, null, null);
        repository.FindByCodeAsync(eventId, "77", Arg.Any<CancellationToken>())
            .Returns(
                Result.Success<IReadOnlyList<DoorPerson>, BaseError>([]),
                Result.Success<IReadOnlyList<DoorPerson>, BaseError>([person]));
        repository.FindByCodeAsync(eventId, person.Id.ToString(), Arg.Any<CancellationToken>())
            .Returns(Result.Success<IReadOnlyList<DoorPerson>, BaseError>([person]));
        repository.CheckInAsync(default, default, default, default!, default, default, default, default)
            .ReturnsForAnyArgs(Result.Success<Guid?, BaseError>(Guid.NewGuid()));
        lookup.ImportByCodeAsync(eventId, "77", Arg.Any<CancellationToken>()).Returns(Result.Success<bool, BaseError>(true));
        var sut = new DoorService(repository, new TestTimeProvider(), lookup);

        var result = await sut.CheckInAsync(eventId, "77", null, null, "qr", Guid.NewGuid(), null, CancellationToken.None);

        result.Value.Status.ShouldBe(DoorCheckInStatus.Entered);
    }

    private sealed class CutResponse : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken) =>
            throw new IOException("la respuesta terminó antes de tiempo");
    }

    [Fact]
    public async Task ConnectorHttp_ReportsUnavailable_WhenTheResponseIsCutShort()
    {
        using var client = new HttpClient(new CutResponse());
        var sut = new ConnectorHttp(client, NullLogger<ConnectorHttp>.Instance);

        var result = await sut.GetAsync(
            "https://cliente.example/lista", ConnectorAuth.None, null, null, TimeSpan.FromSeconds(5), CancellationToken.None);

        result.IsFailure.ShouldBeTrue();
        result.Error.Code.ShouldBe(ConnectorErrors.Unavailable("x").Code);
    }

    [Fact]
    public async Task DoorCheckIn_SaysTheClientSystemDidNotAnswer_WhenTheLookupFails()
    {
        var eventId = Guid.NewGuid();
        var repository = Substitute.For<IDoorRepository>();
        var lookup = Substitute.For<IDoorLookup>();
        repository.RosterOfAsync(eventId, Arg.Any<CancellationToken>())
            .Returns(Result.Success<Maybe<Guid>, BaseError>(Maybe.From(eventId)));
        repository.FindByCodeAsync(eventId, Arg.Any<string>(), Arg.Any<CancellationToken>())
            .Returns(Result.Success<IReadOnlyList<DoorPerson>, BaseError>([]));
        lookup.ImportByCodeAsync(eventId, "77", Arg.Any<CancellationToken>())
            .Returns(Result.Failure<bool, BaseError>(ConnectorErrors.Unavailable("timeout")));
        var sut = new DoorService(repository, new TestTimeProvider(), lookup);

        var result = await sut.CheckInAsync(eventId, "77", null, null, "qr", Guid.NewGuid(), null, CancellationToken.None);

        result.Value.Status.ShouldBe(DoorCheckInStatus.NotFound);
        result.Value.Detail.ShouldBe("No se pudo verificar en el sistema del cliente.");
    }

    [Fact]
    public void Validate_AllowsPostmanPostAndApiKeyQuery_AndRejectsBlockedHeadersOrDelete()
    {
        var okPost = new ConnectorInput(
            "https://api.cliente.do/v1/asistentes",
            ConnectorAuth.ApiKeyQuery,
            "api_key",
            "secret-123",
            Mapping with
            {
                HttpMethod = "POST",
                RequestBody = """{"eventId": 42}""",
                CustomHeaders = new Dictionary<string, string> { ["X-Tenant"] = "acme" },
                NextPagePath = "pagination.next_url",
            },
            30);
        ConnectorService.Validate(ConnectorKind.RosterUrl, okPost).IsSuccess.ShouldBeTrue();

        var blockedHeader = okPost with
        {
            Mapping = okPost.Mapping! with { CustomHeaders = new Dictionary<string, string> { ["Host"] = "evil.local" } },
        };
        ConnectorService.Validate(ConnectorKind.RosterUrl, blockedHeader).IsFailure.ShouldBeTrue();

        var badMethod = okPost with { Mapping = okPost.Mapping! with { HttpMethod = "DELETE" } };
        ConnectorService.Validate(ConnectorKind.RosterUrl, badMethod).IsFailure.ShouldBeTrue();
    }

    [Fact]
    public void Parse_MapsCheckedInQrCodePhone_AndExtractsNextUrl()
    {
        var mapping = Mapping with
        {
            CheckedIn = "presente",
            QrCode = "qr",
            Phone = "tel",
            NextPagePath = "meta.next",
        };
        var body = """{"data":{"people":[{"nombre":"Ana","correo":"a@x.do","id":"E-1","presente":true,"qr":"QR-1","tel":"8095550001"}]},"meta":{"next":"https://api.cliente.do/v1/asistentes?page=2"}}""";

        var people = ConnectorParsing.Parse(body, "application/json", mapping);

        people.ShouldHaveSingleItem();
        people[0].CheckedIn.ShouldBe(true);
        people[0].QrCode.ShouldBe("QR-1");
        people[0].Phone.ShouldBe("8095550001");
        ConnectorParsing.ExtractNextUrl(body, mapping.NextPagePath).ShouldBe("https://api.cliente.do/v1/asistentes?page=2");
    }

    [Fact]
    public async Task SyncRoster_FollowsSameHostPagination_AndStopsOnCrossHostNextUrl()
    {
        var eventId = Guid.NewGuid();
        var connector = new Connector(
            Guid.NewGuid(),
            eventId,
            ConnectorKind.RosterUrl,
            "https://api.cliente.do/asistentes?page=1",
            ConnectorAuth.None,
            null,
            false,
            Mapping with { NextPagePath = "next" },
            60,
            null,
            null);

        var repo = Substitute.For<IConnectorRepository>();
        repo.SecretAsync(connector.Id, Arg.Any<CancellationToken>())
            .Returns(Result.Success<string?, BaseError>(null));
        repo.MarkSyncAsync(connector.Id, Arg.Any<DateTimeOffset>(), Arg.Any<string>(), Arg.Any<CancellationToken>())
            .Returns(UnitResult.Success<BaseError>());

        var http = Substitute.For<IConnectorHttp>();
        http.SendAsync("https://api.cliente.do/asistentes?page=1", Arg.Any<string>(), Arg.Any<string?>(), Arg.Any<string?>(), Arg.Any<TimeSpan>(), Arg.Any<ConnectorHttpOptions?>(), Arg.Any<CancellationToken>())
            .Returns(Result.Success<(int, string, string?), BaseError>((200, """{"data":{"people":[{"nombre":"Ana","correo":"a@x.do"}]},"next":"https://api.cliente.do/asistentes?page=2"}""", "application/json")));
        http.SendAsync("https://api.cliente.do/asistentes?page=2", Arg.Any<string>(), Arg.Any<string?>(), Arg.Any<string?>(), Arg.Any<TimeSpan>(), Arg.Any<ConnectorHttpOptions?>(), Arg.Any<CancellationToken>())
            .Returns(Result.Success<(int, string, string?), BaseError>((200, """{"data":{"people":[{"nombre":"Luis","correo":"l@x.do"}]},"next":"https://otro-host.evil/robar"}""", "application/json")));

        var participants = Substitute.For<IRaffleParticipantRepository>();
        participants.ImportAsync(eventId, Arg.Any<IReadOnlyList<Sorteo360.Events.Core.DTOs.RaffleParticipantInput>>(), false, false, "api", Arg.Any<DateTimeOffset>(), Arg.Any<CancellationToken>(), true)
            .Returns(Result.Success<Sorteo360.Events.Core.DTOs.RaffleParticipantImportResult, BaseError>(
                new Sorteo360.Events.Core.DTOs.RaffleParticipantImportResult(1, 0, 2, [], [])));

        var sut = new ConnectorService(repo, http, participants, new TestTimeProvider());
        var res = await sut.SyncRosterAsync(connector, anonymous: true, CancellationToken.None);

        res.IsSuccess.ShouldBeTrue();
        res.Value.Imported.ShouldBe(2);
        await http.DidNotReceive().SendAsync("https://otro-host.evil/robar", Arg.Any<string>(), Arg.Any<string?>(), Arg.Any<string?>(), Arg.Any<TimeSpan>(), Arg.Any<ConnectorHttpOptions?>(), Arg.Any<CancellationToken>());
    }
}
