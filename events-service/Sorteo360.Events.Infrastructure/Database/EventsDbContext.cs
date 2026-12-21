using Microsoft.EntityFrameworkCore;
using Sorteo360.Events.Core.Accounts;
using Sorteo360.Events.Core.Identity;

namespace Sorteo360.Events.Infrastructure.Database;

/// <summary>
/// Contexto de base de datos para el servicio de eventos.
/// Trabaja con las clases de persistencia internas (<see cref="EventData"/>,
/// <see cref="RoadshowCityData"/>); las entidades de dominio se convierten
/// en el repositorio.
/// </summary>
public sealed class EventsDbContext : DbContext
{
    private readonly ICurrentAccount? _currentAccount;
    private readonly EventReadScope? _eventReadScope;

    public Guid CurrentAccountId => _currentAccount?.AccountId ?? Account.DefaultBanreservasAccountId;

    /// <summary>La petición lee eventos de todas las cuentas (ver <see cref="EventReadScope"/>).</summary>
    public bool ReadsEventsOfAllAccounts => _eventReadScope?.AllAccounts == true;
    internal DbSet<EventData> Events { get; set; } = null!;

    internal DbSet<RoadshowCityData> RoadshowCities { get; set; } = null!;

    internal DbSet<EventImageData> EventImages { get; set; } = null!;

    internal DbSet<StoredFileData> StoredFiles { get; set; } = null!;

    internal DbSet<AccountAssetData> AccountAssets { get; set; } = null!;

    internal DbSet<EventDoorData> EventDoors { get; set; } = null!;

    internal DbSet<CheckInData> CheckIns { get; set; } = null!;

    internal DbSet<DoorAssignmentData> DoorAssignments { get; set; } = null!;

    internal DbSet<StaffShiftData> StaffShifts { get; set; } = null!;

    internal DbSet<StaffShiftTaskData> StaffShiftTasks { get; set; } = null!;

    internal DbSet<TeamShareLinkData> TeamShareLinks { get; set; } = null!;

    internal DbSet<SessionData> Sessions { get; set; } = null!;

    internal DbSet<SessionRegistrationData> SessionRegistrations { get; set; } = null!;

    internal DbSet<ConnectorData> Connectors { get; set; } = null!;

    internal DbSet<ApiKeyData> ApiKeys { get; set; } = null!;

    internal DbSet<IdempotencyKeyData> IdempotencyKeys { get; set; } = null!;

    internal DbSet<CheckInIngestQueueData> CheckInIngestQueue { get; set; } = null!;

    internal DbSet<IngestErrorLogData> IngestErrorLogs { get; set; } = null!;

    internal DbSet<EntryRuleData> EntryRules { get; set; } = null!;

    internal DbSet<RaffleEntryData> RaffleEntries { get; set; } = null!;

    internal DbSet<VendorData> Vendors { get; set; } = null!;

    internal DbSet<VendorStaffData> VendorStaff { get; set; } = null!;

    internal DbSet<VendorWindowData> VendorWindows { get; set; } = null!;

    internal DbSet<VendorDocumentData> VendorDocuments { get; set; } = null!;

    internal DbSet<DemoRequestData> DemoRequests { get; set; } = null!;
    internal DbSet<QuickRaffleUsageData> QuickRaffleUsages { get; set; } = null!;

    internal DbSet<QuickSplitData> QuickSplits { get; set; } = null!;

    internal DbSet<VendorAccessLogData> VendorAccessLog { get; set; } = null!;

    internal DbSet<RaffleData> Raffles { get; set; } = null!;

    internal DbSet<RaffleResetData> RaffleResets { get; set; } = null!;

    internal DbSet<RaffleRoundData> RaffleRounds { get; set; } = null!;

    internal DbSet<PrizeData> Prizes { get; set; } = null!;

    internal DbSet<RaffleAttendeeOverrideData> RaffleAttendeeOverrides { get; set; } = null!;

    internal DbSet<RaffleAttendeeData> RaffleAttendees { get; set; } = null!;

    internal DbSet<RaffleParticipantData> RaffleParticipants { get; set; } = null!;

    internal DbSet<RaffleTicketChangeData> RaffleTicketChanges { get; set; } = null!;

    internal DbSet<BrandingSettingData> BrandingSettings { get; set; } = null!;

    internal DbSet<AccountScreenTemplateData> AccountScreenTemplates { get; set; } = null!;

    internal DbSet<FeatureSwitchData> FeatureSwitches { get; set; } = null!;
    internal DbSet<ModalityStateData> ModalityStates { get; set; } = null!;

    internal DbSet<AccountData> Accounts { get; set; } = null!;

    internal DbSet<PlanRequestData> PlanRequests { get; set; } = null!;

    internal DbSet<AccountActivationData> AccountActivations { get; set; } = null!;

    internal DbSet<AccountMonthlyUsageData> AccountMonthlyUsages { get; set; } = null!;

    internal DbSet<PrizeDrawData> PrizeDraws { get; set; } = null!;

    internal DbSet<PrizeHandoverData> PrizeHandovers { get; set; } = null!;

    internal DbSet<NotarialRecordData> NotarialRecords { get; set; } = null!;

    internal DbSet<InvoicePromoData> InvoicePromos { get; set; } = null!;

    internal DbSet<InvoiceSubmissionData> InvoiceSubmissions { get; set; } = null!;

    internal DbSet<PeerMessageConfigData> PeerMessageConfigs { get; set; } = null!;

    internal DbSet<PeerMessageData> PeerMessages { get; set; } = null!;

    internal DbSet<LoyaltyCampaignData> Campaigns { get; set; } = null!;

    internal DbSet<CampaignBonusRuleData> CampaignBonusRules { get; set; } = null!;

    internal DbSet<CampaignBinTypeData> CampaignBinTypes { get; set; } = null!;

    internal DbSet<LoyaltyMovementData> LoyaltyMovements { get; set; } = null!;

    internal DbSet<CampaignPrizeData> CampaignPrizes { get; set; } = null!;

    internal DbSet<PrizeWheelData> PrizeWheels { get; set; } = null!;

    internal DbSet<PrizeWheelSegmentData> PrizeWheelSegments { get; set; } = null!;

    internal DbSet<PrizeWheelPlayerData> PrizeWheelPlayers { get; set; } = null!;

    internal DbSet<PrizeWheelSpinData> PrizeWheelSpins { get; set; } = null!;

    /// <summary>
    /// Las plantillas de correo de este servicio, sembradas por una migración de datos. Catálogo
    /// de solo lectura en fase 1.
    /// </summary>
    internal DbSet<NotificationTemplateData> NotificationTemplates { get; set; } = null!;

    public EventsDbContext(
        DbContextOptions<EventsDbContext> options,
        ICurrentAccount? currentAccount = null,
        EventReadScope? eventReadScope = null)
        : base(options)
    {
        _currentAccount = currentAccount;
        _eventReadScope = eventReadScope;
    }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(EventsDbContext).Assembly);

        // Aislamiento por cuenta (§9.4, R7, S4): eventos, marcas y archivos de otra cuenta quedan ocultos (404).
        modelBuilder.Entity<EventData>()
            .HasQueryFilter(e => e.DeletedAt == null && (ReadsEventsOfAllAccounts || e.AccountId == CurrentAccountId));

        modelBuilder.Entity<BrandingSettingData>()
            .HasQueryFilter(b => b.AccountId == CurrentAccountId);

        modelBuilder.Entity<StoredFileData>()
            .HasQueryFilter(f => f.AccountId == CurrentAccountId);

        modelBuilder.Entity<ApiKeyData>()
            .HasQueryFilter(k => k.AccountId == CurrentAccountId);

        modelBuilder.Entity<AccountAssetData>()
            .HasQueryFilter(a => a.DeletedAt == null && a.AccountId == CurrentAccountId);

        // Las imágenes no llevan cuenta: la heredan de su evento, que ya está filtrado. Sin esto,
        // DELETE events/{id}/images/{imageId} borraba la imagen de un evento de otra cuenta
        // (auditoría run-1, pendiente 5). Reemplaza el filtro de EventImageConfiguration, así que
        // repite el deleted_at.
        modelBuilder.Entity<EventImageData>()
            .HasQueryFilter(i => i.DeletedAt == null && Events.Any(e => e.Id == i.EventId));

        modelBuilder.Entity<PrizeWheelData>()
            .HasQueryFilter(w => w.AccountId == CurrentAccountId && Events.Any(e => e.Id == w.EventId));

        modelBuilder.Entity<PeerMessageConfigData>()
            .HasQueryFilter(c => c.AccountId == CurrentAccountId);

        modelBuilder.Entity<PeerMessageData>()
            .HasQueryFilter(m => m.AccountId == CurrentAccountId);

        modelBuilder.Entity<DoorAssignmentData>()
            .HasQueryFilter(a => a.AccountId == CurrentAccountId);

        modelBuilder.Entity<StaffShiftData>()
            .HasQueryFilter(s => s.AccountId == CurrentAccountId);

        modelBuilder.Entity<StaffShiftTaskData>()
            .HasQueryFilter(t => t.AccountId == CurrentAccountId);

        modelBuilder.Entity<TeamShareLinkData>()
            .HasQueryFilter(l => l.AccountId == CurrentAccountId);

        modelBuilder.Entity<LoyaltyCampaignData>()
            .HasQueryFilter(c => c.AccountId == CurrentAccountId);

        modelBuilder.Entity<CampaignBonusRuleData>()
            .HasQueryFilter(r => r.AccountId == CurrentAccountId);

        modelBuilder.Entity<CampaignBinTypeData>()
            .HasQueryFilter(b => b.AccountId == CurrentAccountId);

        modelBuilder.Entity<LoyaltyMovementData>()
            .HasQueryFilter(m => m.AccountId == CurrentAccountId);

        modelBuilder.Entity<CampaignPrizeData>()
            .HasQueryFilter(p => p.AccountId == CurrentAccountId);
    }

    public override Task<int> SaveChangesAsync(CancellationToken cancellationToken = default)
    {
        // S4: estampar la cuenta actual en cada StoredFileData nuevo cuando hay cuenta activa en la petición.
        if (_currentAccount?.TryAccountId is { } accountId && accountId != Guid.Empty)
        {
            foreach (var entry in ChangeTracker.Entries<StoredFileData>())
            {
                if (entry.State == EntityState.Added)
                    entry.Entity.AccountId = accountId;
            }
        }

        // El ID normalizado y el texto de búsqueda de la puerta se derivan al guardar, en un lugar.
        foreach (var entry in ChangeTracker.Entries<RaffleParticipantData>())
        {
            if (entry.State is not (EntityState.Added or EntityState.Modified))
                continue;
            var p = entry.Entity;
            p.EmployeeCodeNormalized = Core.Doors.PersonText.NormalizeId(p.EmployeeCode);
            p.SearchText = Core.Doors.PersonText.SearchText(p.FullName, p.EmployeeCode, p.Department, p.Location);
        }

        return base.SaveChangesAsync(cancellationToken);
    }
}
