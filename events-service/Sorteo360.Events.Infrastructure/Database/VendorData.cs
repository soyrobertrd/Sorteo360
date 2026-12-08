namespace Sorteo360.Events.Infrastructure.Database;

/// <summary>Un proveedor del evento. El enlace del portal se guarda como hash SHA-256.</summary>
internal sealed class VendorData
{
    public Guid Id { get; set; }
    public Guid EventId { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? TaxId { get; set; }
    public string? ServiceType { get; set; }
    public string? ContactName { get; set; }
    public string? ContactPhone { get; set; }
    public string? ContactEmail { get; set; }
    public string? Notes { get; set; }
    public string Status { get; set; } = "invited";
    public int MaxStaff { get; set; }
    public DateTimeOffset? RegistrationDeadline { get; set; }
    public string PortalTokenHash { get; set; } = string.Empty;
    public DateTimeOffset? PortalTokenExpiresAt { get; set; }
    public List<Guid> WindowIds { get; set; } = [];
    public DateTimeOffset CreatedAt { get; set; }
}

/// <summary>Una persona del proveedor. ID, teléfono y placa se borran 90 días después del evento.</summary>
internal sealed class VendorStaffData
{
    public Guid Id { get; set; }
    public Guid VendorId { get; set; }
    public Guid EventId { get; set; }
    public string FullName { get; set; } = string.Empty;
    public string? IdNumber { get; set; }
    public string? IdNormalized { get; set; }
    public string? Position { get; set; }
    public string? Phone { get; set; }
    public string? Plate { get; set; }
    public string Status { get; set; } = "pending";
    public string CredentialCode { get; set; } = string.Empty;
    public List<Guid>? WindowIds { get; set; }
    public string? Note { get; set; }
    public Guid? PhotoFileId { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset? PurgedAt { get; set; }
}

/// <summary>Un documento del proveedor (seguro, permiso) con su vencimiento.</summary>
internal sealed class VendorDocumentData
{
    public Guid Id { get; set; }
    public Guid VendorId { get; set; }
    public string Name { get; set; } = string.Empty;
    public DateOnly? ExpiresOn { get; set; }
    public Guid StoredFileId { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
}

/// <summary>Una franja de acceso de proveedores; sin puertas = todas.</summary>
internal sealed class VendorWindowData
{
    public Guid Id { get; set; }
    public Guid EventId { get; set; }
    public string Name { get; set; } = string.Empty;
    public DateTimeOffset StartsAt { get; set; }
    public DateTimeOffset EndsAt { get; set; }
    public List<Guid> DoorIds { get; set; } = [];
}

/// <summary>Una lectura en la puerta: entrada o salida, con lo que se decidió.</summary>
internal sealed class VendorAccessLogData
{
    public Guid Id { get; set; }
    public Guid EventId { get; set; }
    public Guid StaffId { get; set; }
    public Guid VendorId { get; set; }
    public Guid? DoorId { get; set; }
    public string? DoorName { get; set; }
    public string Direction { get; set; } = "in";
    public DateTimeOffset At { get; set; }
    public Guid ById { get; set; }
    public string? ByName { get; set; }
    public string Result { get; set; } = string.Empty;
    public string? Note { get; set; }
}
