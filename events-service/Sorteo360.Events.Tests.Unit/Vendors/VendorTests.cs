using CSharpFunctionalExtensions;
using NSubstitute;
using Shouldly;
using Sorteo360.Events.Core.Doors;
using Sorteo360.Events.Core.Files;
using Sorteo360.Platform.Files;
using Sorteo360.Events.Core.Vendors;
using Sorteo360.Events.Tests.Unit.Shared;
using Sorteo360.Platform.Errors;

namespace Sorteo360.Events.Tests.Unit.Vendors;

public sealed class VendorTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 20, 15, 0, 0, TimeSpan.Zero);
    private static readonly Guid DoorA = Guid.NewGuid();
    private static readonly Guid DoorB = Guid.NewGuid();
    private static readonly VendorWindow Montaje = new(Guid.NewGuid(), Guid.Empty, "Montaje", Now.AddHours(-2), Now.AddHours(1), [DoorA]);
    private static readonly VendorWindow Evento = new(Guid.NewGuid(), Guid.Empty, "Evento", Now.AddHours(3), Now.AddHours(8), []);
    private static readonly Dictionary<Guid, string> Doors = new() { [DoorA] = "Carga", [DoorB] = "Principal" };

    private static Vendor Vendor(string status = VendorStatus.Approved, params Guid[] windows) => new(
        Guid.NewGuid(), Guid.Empty, "Banquetes Caribe", null, "Banquete", null, null, null, null, status, 20, null, null,
        windows.Length == 0 ? [Montaje.Id, Evento.Id] : windows, Now);

    private static VendorStaff Staff(string status = VendorStaffStatus.Approved, IReadOnlyList<Guid>? windows = null) => new(
        Guid.NewGuid(), Guid.Empty, "Luis Peña", "001-1234567-8", "Mesero", null, null, status, "V-ABCDEFGHJK", windows, null);

    private static (string Result, string Direction, VendorWindow? Window, string Message) Decide(
        VendorStaff staff, Vendor vendor, Guid? door, string? last = null, string? requested = null, DateTimeOffset? at = null) =>
        VendorAccess.Decide(staff, vendor, [Montaje, Evento], door, Doors, at ?? Now, last, requested);

    [Fact]
    public void Decide_AllowsEntry_InsideTheWindowAndThroughAnAllowedDoor()
    {
        var d = Decide(Staff(), Vendor(), DoorA);

        d.Result.ShouldBe(VendorAccessResult.Allowed);
        d.Direction.ShouldBe(VendorDirection.In);
        d.Window!.Name.ShouldBe("Montaje");
    }

    [Fact]
    public void Decide_DeniesTheDoor_AndNamesTheDoorsThatAreAllowed()
    {
        var d = Decide(Staff(), Vendor(), DoorB);

        d.Result.ShouldBe(VendorAccessResult.DeniedDoor);
        d.Message.ShouldContain("Carga");
    }

    [Fact]
    public void Decide_WindowEndIsExclusive_AndStartIsInclusive()
    {
        Decide(Staff(), Vendor(), DoorA, at: Montaje.EndsAt).Result.ShouldBe(VendorAccessResult.DeniedWindow);
        Decide(Staff(), Vendor(), DoorB, at: Evento.StartsAt).Result.ShouldBe(VendorAccessResult.Allowed);
    }

    [Theory]
    [InlineData(VendorStatus.Submitted, VendorStaffStatus.Approved)]
    [InlineData(VendorStatus.Approved, VendorStaffStatus.Revoked)]
    [InlineData(VendorStatus.Approved, VendorStaffStatus.Pending)]
    public void Decide_DeniesEntry_WhenTheVendorOrThePersonIsNotApproved(string vendor, string staff)
    {
        Decide(Staff(staff), Vendor(vendor), DoorA).Result.ShouldBe(VendorAccessResult.DeniedStatus);
    }

    [Fact]
    public void Decide_AlternatesToExit_AndAnExitIsNeverBlocked()
    {
        var d = Decide(Staff(VendorStaffStatus.Revoked), Vendor(), DoorB, last: VendorDirection.In, at: Now.AddDays(3));

        d.Direction.ShouldBe(VendorDirection.Out);
        d.Result.ShouldBe(VendorAccessResult.Allowed);
    }

    [Fact]
    public void Decide_UsesThePersonsOwnWindows_WhenSet()
    {
        Decide(Staff(windows: [Evento.Id]), Vendor(), DoorA).Result.ShouldBe(VendorAccessResult.DeniedWindow);
    }

    [Fact]
    public void Codes_AreUnambiguousAndTokensHashStably()
    {
        var code = VendorAccess.NewCredentialCode();
        code.ShouldStartWith("V-");
        code.Length.ShouldBe(12);
        code.IndexOfAny(['0', 'O', '1', 'I']).ShouldBe(-1);
        var token = VendorAccess.NewPortalToken();
        VendorAccess.HashToken(token).ShouldBe(VendorAccess.HashToken(token));
        VendorAccess.HashToken(token).Length.ShouldBe(64);
    }

    private readonly IVendorRepository _repo = Substitute.For<IVendorRepository>();
    private readonly IDoorRepository _doors = Substitute.For<IDoorRepository>();

    private static TestTimeProvider Clock()
    {
        var clock = new TestTimeProvider();
        clock.Advance(Now - clock.GetUtcNow());
        return clock;
    }

    private VendorService Service(Vendor vendor)
    {
        _repo.FindByTokenAsync(Arg.Any<string>(), Arg.Any<CancellationToken>())
            .Returns(Result.Success<Maybe<(Vendor, string)>, BaseError>(Maybe.From((vendor, "Fiesta"))));
        _repo.IdsTakenElsewhereAsync(default, default, default!, default).ReturnsForAnyArgs(Result.Success<IReadOnlyList<string>, BaseError>([]));
        _repo.ListStaffAsync(default, default).ReturnsForAnyArgs(Result.Success<IReadOnlyList<VendorStaff>, BaseError>([]));
        _repo.ListWindowsAsync(default, default).ReturnsForAnyArgs(Result.Success<IReadOnlyList<VendorWindow>, BaseError>([]));
        _repo.ReplaceStaffAsync(default, default, default!, default).ReturnsForAnyArgs(Result.Success<IReadOnlyList<VendorStaff>, BaseError>([]));
        return new VendorService(_repo, _doors, Clock());
    }

    [Fact]
    public async Task Portal_RefusesRepeatedIds_EvenWithDifferentFormatting()
    {
        var sut = Service(Vendor(VendorStatus.Invited) with { PortalTokenExpiresAt = Now.AddDays(1) });

        var r = await sut.PortalSaveAsync("tok", [new("Ana", "001-1234567-8", null, null, null), new("Ana B", "00112345678", null, null, null)], false, CancellationToken.None);

        r.Error.Code.ShouldBe("VENDOR_STAFF_DUPLICATE_ID");
    }

    [Fact]
    public async Task Portal_RefusesMoreStaffThanTheMaximum()
    {
        var sut = Service(Vendor(VendorStatus.Invited) with { MaxStaff = 1, PortalTokenExpiresAt = Now.AddDays(1) });

        var r = await sut.PortalSaveAsync("tok", [new("Ana", "1", null, null, null), new("Luis", "2", null, null, null)], false, CancellationToken.None);

        r.Error.Code.ShouldBe("VENDOR_STAFF_LIMIT");
    }

    [Fact]
    public async Task Portal_IsClosed_AfterTheDeadlineOrWithAnExpiredLink()
    {
        var late = Service(Vendor(VendorStatus.Invited) with { RegistrationDeadline = Now.AddHours(-1), PortalTokenExpiresAt = Now.AddDays(2) });
        (await late.PortalSaveAsync("tok", [], false, CancellationToken.None)).Error.Code.ShouldBe("VENDOR_PORTAL_CLOSED");

        var expired = Service(Vendor(VendorStatus.Invited) with { PortalTokenExpiresAt = Now.AddMinutes(-1) });
        (await expired.PortalViewAsync("tok", CancellationToken.None)).Error.Code.ShouldBe("VENDOR_PORTAL_CLOSED");
    }
    [Theory]
    [InlineData(true, "compras@banquetes.do", true)]
    [InlineData(true, null, false)]
    [InlineData(false, "compras@banquetes.do", false)]
    public async Task Create_EmailsThePortalLink_OnlyWhenAskedAndThereIsAnAddress(bool sendEmail, string? email, bool expected)
    {
        var eventId = Guid.NewGuid();
        var notifier = Substitute.For<IVendorPortalNotifier>();
        notifier.SendPortalLinkAsync(default!, default!, default!, default).ReturnsForAnyArgs(true);
        _repo.RosterOfAsync(eventId, Arg.Any<CancellationToken>())
            .Returns(Result.Success<Maybe<(Guid, string)>, BaseError>(Maybe.From((eventId, "Fiesta"))));
        _repo.AddAsync(default!, default!, default).ReturnsForAnyArgs(c => Result.Success<Vendor, BaseError>(c.Arg<Vendor>()));
        var sut = new VendorService(_repo, _doors, Clock(), notifier);

        var r = await sut.CreateAsync(
            eventId, new VendorInput("Banquetes Caribe", null, null, "Ana", null, email, null, 10, null, null), CancellationToken.None, sendEmail);

        r.IsSuccess.ShouldBeTrue();
        r.Value.Emailed.ShouldBe(expected);
        await notifier.Received(expected ? 1 : 0)
            .SendPortalLinkAsync(Arg.Any<Vendor>(), "Fiesta", r.Value.PortalToken, Arg.Any<CancellationToken>());
    }

    [Fact]
    public void Inside_FlagsWhoIsStillInAfterTheirWindowsClosed()
    {
        var vendor = Vendor();
        var enHorario = Staff() with { FullName = "Ana" };
        var pasado = Staff(windows: [Montaje.Id]) with { FullName = "Beto" };

        var rows = VendorAccess.Inside([(enHorario, vendor), (pasado, vendor)], [Montaje, Evento], Montaje.EndsAt.AddMinutes(30));

        rows.ShouldHaveSingleItem().People.ShouldBe(["Ana", "Beto"]);
        rows[0].OutsideWindow.ShouldBe(["Ana", "Beto"]);
        VendorAccess.Inside([(enHorario, vendor), (pasado, vendor)], [Montaje, Evento], Evento.StartsAt)[0].OutsideWindow.ShouldBe(["Beto"]);
    }

    [Fact]
    public async Task Portal_RefusesAPhotoForARevokedPerson_WithoutStoringBytes()
    {
        var vendor = Vendor(VendorStatus.Approved) with { PortalTokenExpiresAt = Now.AddDays(1) };
        var revoked = Staff(VendorStaffStatus.Revoked);
        Service(vendor);
        _repo.ListStaffAsync(default, default).ReturnsForAnyArgs(Result.Success<IReadOnlyList<VendorStaff>, BaseError>([revoked]));
        var store = Substitute.For<IFileStore>();
        var sut = new VendorService(_repo, _doors, Clock(), null, store, Substitute.For<IUploadPolicy>());

        var r = await sut.PortalSetStaffPhotoAsync("token", revoked.Id, new VendorUpload(new MemoryStream([1]), "a.jpg", "image/jpeg"), CancellationToken.None);

        r.Error.Code.ShouldBe("VENDOR_STAFF_NOT_FOUND");
        await store.DidNotReceiveWithAnyArgs().SaveAsync(default!, default!, default!, default);
    }

    [Fact]
    public async Task Portal_StopsAtTheDocumentLimit_BeforeStoringBytes()
    {
        var vendor = Vendor(VendorStatus.Invited) with { PortalTokenExpiresAt = Now.AddDays(1) };
        Service(vendor);
        var docs = Enumerable.Range(0, VendorService.MaxDocuments)
            .Select(i => new VendorDocument(Guid.NewGuid(), vendor.Id, $"Doc {i}", null, Guid.NewGuid(), "d.pdf", "application/pdf", Now))
            .ToList();
        _repo.ListDocumentsAsync(default, default).ReturnsForAnyArgs(Result.Success<IReadOnlyList<VendorDocument>, BaseError>(docs));
        var store = Substitute.For<IFileStore>();
        var sut = new VendorService(_repo, _doors, Clock(), null, store, Substitute.For<IUploadPolicy>());

        var r = await sut.PortalAddDocumentAsync("token", "Seguro", null, new VendorUpload(new MemoryStream([1]), "s.pdf", "application/pdf"), CancellationToken.None);

        r.Error.Code.ShouldBe("VENDOR_DOCUMENT_LIMIT");
        await store.DidNotReceiveWithAnyArgs().SaveAsync(default!, default!, default!, default);
    }

    [Fact]
    public async Task Access_DeniesAVendor_AtAParticipantsOnlyDoor_ButLetsThemOut()
    {
        var eventId = Guid.NewGuid();
        var door = new Door(DoorA, eventId, "Principal", true, null, Now, DoorAudience.Participants);
        var vendor = Vendor();
        var staff = Staff();
        _repo.RosterOfAsync(eventId, Arg.Any<CancellationToken>())
            .Returns(Result.Success<Maybe<(Guid, string)>, BaseError>(Maybe.From((eventId, "Fiesta"))));
        _doors.ListAsync(eventId, Arg.Any<CancellationToken>()).Returns(Result.Success<IReadOnlyList<Door>, BaseError>([door]));
        _repo.FindStaffAsync(default, default!, default).ReturnsForAnyArgs(
            Result.Success<Maybe<(VendorStaff, Vendor)>, BaseError>(Maybe.From((staff, vendor))));
        _repo.ListWindowsAsync(default, default).ReturnsForAnyArgs(Result.Success<IReadOnlyList<VendorWindow>, BaseError>([Montaje, Evento]));
        _repo.AddEntryAsync(default!, default).ReturnsForAnyArgs(Result.Success<Guid, BaseError>(Guid.NewGuid()));
        var sut = new VendorService(_repo, _doors, Clock());

        _repo.LastDirectionAsync(default, default).ReturnsForAnyArgs(Result.Success<string?, BaseError>(null));
        var entrada = await sut.AccessAsync(eventId, "V-ABCDEFGHJK", DoorA, null, false, null, Guid.NewGuid(), null, CancellationToken.None);
        entrada.Value.Result.ShouldBe(VendorAccessResult.DeniedDoor);

        var salida = await sut.AccessAsync(eventId, "V-ABCDEFGHJK", DoorA, VendorDirection.Out, false, null, Guid.NewGuid(), null, CancellationToken.None);
        salida.Value.Result.ShouldBe(VendorAccessResult.Allowed);
    }

    [Fact]
    public async Task Portal_RejectsAnId_WithoutLettersOrDigits()
    {
        var sut = Service(Vendor(VendorStatus.Invited) with { PortalTokenExpiresAt = Now.AddDays(1) });

        var r = await sut.PortalSaveAsync("tok", [new("Ana", "---", null, null, null)], false, CancellationToken.None);

        r.Error.Code.ShouldBe("VENDOR_INVALID");
        await _repo.DidNotReceiveWithAnyArgs().ReplaceStaffAsync(default, default, default!, default);
    }

    [Fact]
    public async Task Portal_StopsAtStorageQuota_BeforeStoringBytes()
    {
        var vendor = Vendor(VendorStatus.Invited) with { PortalTokenExpiresAt = Now.AddDays(1) };
        var staff = Staff(VendorStaffStatus.Pending);
        Service(vendor);
        _repo.ListStaffAsync(default, default).ReturnsForAnyArgs(Result.Success<IReadOnlyList<VendorStaff>, BaseError>([staff]));
        _repo.ListDocumentsAsync(default, default).ReturnsForAnyArgs(Result.Success<IReadOnlyList<VendorDocument>, BaseError>([]));
        _repo.StorageUsedBytesAsync(default, default).ReturnsForAnyArgs(Result.Success<long, BaseError>(VendorService.MaxStorageBytesPerVendor));
        var store = Substitute.For<IFileStore>();
        var sut = new VendorService(_repo, _doors, Clock(), null, store, Substitute.For<IUploadPolicy>());

        var photoResult = await sut.PortalSetStaffPhotoAsync("token", staff.Id, new VendorUpload(new MemoryStream([1]), "a.jpg", "image/jpeg"), CancellationToken.None);
        var docResult = await sut.PortalAddDocumentAsync("token", "Seguro", null, new VendorUpload(new MemoryStream([1]), "s.pdf", "application/pdf"), CancellationToken.None);

        photoResult.Error.Code.ShouldBe("VENDOR_STORAGE_LIMIT");
        docResult.Error.Code.ShouldBe("VENDOR_STORAGE_LIMIT");
        await store.DidNotReceiveWithAnyArgs().SaveAsync(default!, default!, default!, default);
    }

    [Fact]
    public async Task Portal_DiscardsPreviousPhotoBytes_WhenPhotoIsReplaced()
    {
        var vendor = Vendor(VendorStatus.Invited) with { PortalTokenExpiresAt = Now.AddDays(1) };
        var staff = Staff(VendorStaffStatus.Pending);
        Service(vendor);
        _repo.ListStaffAsync(default, default).ReturnsForAnyArgs(Result.Success<IReadOnlyList<VendorStaff>, BaseError>([staff]));
        _repo.StorageUsedBytesAsync(default, default).ReturnsForAnyArgs(Result.Success<long, BaseError>(1024));
        _repo.SetStaffPhotoAsync(default, default, default, default).ReturnsForAnyArgs(
            Result.Success<Maybe<(VendorStaff, string?)>, BaseError>(Maybe.From<(VendorStaff, string?)>((staff, "old-photo-key"))));
        var store = Substitute.For<IFileStore>();
        store.SaveAsync(default!, default!, default!, default).ReturnsForAnyArgs(
            new StoredFileLocation("filesystem", "new-photo-key", 2048, "sha256-abc"));
        var uploads = Substitute.For<IUploadPolicy>();
        uploads.InspectImageAsync(default!, default!, default!, default).ReturnsForAnyArgs(
            Result.Success<FileSignature, BaseError>(FileSignatures.Jpeg));
        var sut = new VendorService(_repo, _doors, Clock(), null, store, uploads);

        var r = await sut.PortalSetStaffPhotoAsync("token", staff.Id, new VendorUpload(new MemoryStream([1]), "a.jpg", "image/jpeg"), CancellationToken.None);

        r.IsSuccess.ShouldBeTrue();
        await store.Received(1).DeleteAsync("old-photo-key", Arg.Any<CancellationToken>());
    }
}
