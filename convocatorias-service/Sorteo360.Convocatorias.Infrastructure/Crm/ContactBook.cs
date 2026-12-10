using Microsoft.EntityFrameworkCore;
using Sorteo360.Convocatorias.Core.Contacts;
using Sorteo360.Convocatorias.Infrastructure.Database;

namespace Sorteo360.Convocatorias.Infrastructure.Crm;

/// <summary>
/// El directorio de contactos propio. Responde tanto al módulo Contactos como a las campañas, en
/// el lugar del CRM externo cuando no hay <c>Services:Crm:BaseUrl</c>.
/// <para>
/// Todo va acotado a la cuenta, salvo la baja: llega del enlace anónimo de un correo, con el id
/// del contacto dentro de un token firmado.
/// </para>
/// </summary>
public sealed class ContactBook(ConvocatoriasDbContext context, ICurrentAccount account, TimeProvider clock)
    : IContactBook, ICrmContactsClient
{
    private IQueryable<ContactData> Own()
    {
        var accountId = account.AccountId;
        return context.Contacts.AsNoTracking().Where(c => accountId != null && c.AccountId == accountId);
    }

    public async Task<ContactPage> ListAsync(string? search, int page, int pageSize, CancellationToken cancellationToken)
    {
        var query = Own();
        if (!string.IsNullOrWhiteSpace(search))
        {
            var pattern = $"%{search.Trim().Replace("\\", "\\\\").Replace("%", "\\%").Replace("_", "\\_")}%";
            query = query.Where(c =>
                EF.Functions.ILike(c.FirstName + " " + c.LastName, pattern)
                || EF.Functions.ILike(c.Email, pattern)
                || (c.Company != null && EF.Functions.ILike(c.Company, pattern)));
        }

        var total = await query.CountAsync(cancellationToken);
        var rows = await Page(query, page, pageSize).ToListAsync(cancellationToken);

        return new ContactPage([.. rows.Select(ToContact)], total, page, pageSize);
    }

    public async Task<ContactImportResult> ImportAsync(
        IReadOnlyList<ContactInput> contacts,
        CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(contacts);

        if (account.AccountId is not { } accountId)
            return new ContactImportResult(0, 0, contacts.Count);

        var valid = new Dictionary<string, ContactInput>(StringComparer.Ordinal);
        var skipped = 0;
        foreach (var contact in contacts)
        {
            var email = Normalize(contact.Email);
            if (string.IsNullOrWhiteSpace(contact.FirstName) || !IsEmail(email))
                skipped++;
            else
                valid[email] = contact;
        }

        var emails = valid.Keys.ToList();
        var existing = await context.Contacts
            .Where(c => c.AccountId == accountId && emails.Contains(c.Email))
            .ToDictionaryAsync(c => c.Email, cancellationToken);

        var now = clock.GetUtcNow();
        foreach (var (email, input) in valid)
        {
            if (!existing.TryGetValue(email, out var row))
            {
                context.Contacts.Add(row = new ContactData
                {
                    Id = Guid.NewGuid(),
                    AccountId = accountId,
                    Email = email,
                    FirstName = "",
                    LastName = "",
                    CreatedAt = now,
                });
            }

            row.FirstName = Cut(input.FirstName, 200) ?? "";
            row.LastName = Cut(input.LastName, 200) ?? row.LastName;
            // Un archivo sin teléfono o sin empresa no borra los que ya se tenían.
            row.Phone = Cut(input.Phone, 50) ?? row.Phone;
            row.Company = Cut(input.Company, 200) ?? row.Company;
            row.UpdatedAt = now;
        }

        // shortcut: dos importaciones simultáneas del mismo correo chocan con el índice único y la
        // segunda falla entera; reintentar basta. Pasar a ON CONFLICT si llega a ocurrir.
        await context.SaveChangesAsync(cancellationToken);

        return new ContactImportResult(valid.Count - existing.Count, existing.Count, skipped);
    }

    public async Task<bool> SetDoNotInviteAsync(Guid id, bool doNotInvite, CancellationToken cancellationToken) =>
        await Own()
            .Where(c => c.Id == id)
            .ExecuteUpdateAsync(
                s => s.SetProperty(c => c.DoNotInvite, doNotInvite).SetProperty(c => c.UpdatedAt, clock.GetUtcNow()),
                cancellationToken) > 0;

    public async Task<ContactDeletion> DeleteAsync(Guid id, CancellationToken cancellationToken)
    {
        if (await Own().Where(c => c.Id == id && c.OptedOutAt == null).ExecuteDeleteAsync(cancellationToken) > 0)
            return ContactDeletion.Deleted;

        return await Own().AnyAsync(c => c.Id == id, cancellationToken)
            ? ContactDeletion.OptedOut
            : ContactDeletion.NotFound;
    }

    // ---------- Lo que las campañas le piden a "el CRM" ----------

    public async Task<CrmContactPageResponse?> ListContactsAsync(
        IReadOnlyList<string> classifications,
        IReadOnlyList<string> companyCategories,
        int page,
        int pageSize,
        CancellationToken cancellationToken)
    {
        // Aquí no hay clasificaciones ni categorías: un filtro que no se puede cumplir no elige a
        // nadie, en vez de elegir a todos.
        var query = classifications.Count > 0 || companyCategories.Count > 0 ? Own().Where(_ => false) : Own();
        return await ToCrmPageAsync(query, page, pageSize, cancellationToken);
    }

    public async Task<CrmContactPageResponse?> ListContactsByIdAsync(
        IReadOnlyList<Guid> contactIds,
        int page,
        int pageSize,
        CancellationToken cancellationToken) =>
        await ToCrmPageAsync(Own().Where(c => contactIds.Contains(c.Id)), page, pageSize, cancellationToken);

    public async Task<CrmContactPageResponse?> FindContactByEmailAsync(string email, CancellationToken cancellationToken)
    {
        var normalized = Normalize(email);
        return await ToCrmPageAsync(Own().Where(c => c.Email == normalized), 1, 1, cancellationToken);
    }

    public async Task<CrmCreateContactResponse> CreateContactAsync(
        CrmCreateContactRequest request,
        CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);

        // La inscripción pública llega sin cuenta: sigue su camino sin entrar a ningún directorio.
        if (account.AccountId is null)
            return new CrmCreateContactResponse(Guid.NewGuid(), null);

        await ImportAsync(
            [new ContactInput(request.FirstName, request.LastName, request.Email, request.Phone, null)],
            cancellationToken);

        var email = Normalize(request.Email);
        var row = await Own().SingleOrDefaultAsync(c => c.Email == email, cancellationToken);
        return new CrmCreateContactResponse(row?.Id, null);
    }

    public async Task<CrmOptOutOutcome> OptOutContactAsync(
        Guid contactId,
        CrmOptOutRequest request,
        CancellationToken cancellationToken)
    {
        var now = clock.GetUtcNow();
        var rows = await context.Contacts
            .Where(c => c.Id == contactId)
            .ExecuteUpdateAsync(
                s => s.SetProperty(c => c.OptedOutAt, c => c.OptedOutAt ?? now),
                cancellationToken);

        return rows > 0 ? CrmOptOutOutcome.Pushed : CrmOptOutOutcome.ContactGone;
    }

    public async Task<IReadOnlyList<CrmMailabilityResponse>?> CheckMailabilityAsync(
        CrmMailabilityRequest request,
        CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);

        var rows = await Own().Where(c => request.Ids.Contains(c.Id)).ToListAsync(cancellationToken);

        return [.. rows
            .Select(ToContact)
            .Select(c => new CrmMailabilityResponse(c.Id, c.SuppressionReason is null, c.SuppressionReason))];
    }

    public Task<CrmByIdRead<CrmContactListResponse>> GetContactListAsync(
        Guid contactListId,
        CancellationToken cancellationToken) =>
        Task.FromResult(new CrmByIdRead<CrmContactListResponse>(false, null));

    private async Task<CrmContactPageResponse> ToCrmPageAsync(
        IQueryable<ContactData> query,
        int page,
        int pageSize,
        CancellationToken cancellationToken)
    {
        var total = await query.CountAsync(cancellationToken);
        var rows = await Page(query, page, pageSize).ToListAsync(cancellationToken);

        return new CrmContactPageResponse(
            [.. rows
                .Select(ToContact)
                .Select(c => new CrmContactResponse(
                    c.Id, c.FirstName, c.LastName, c.Email, c.SuppressionReason is null, c.SuppressionReason))],
            total,
            page,
            pageSize);
    }

    private static IQueryable<ContactData> Page(IQueryable<ContactData> query, int page, int pageSize) =>
        query.OrderBy(c => c.FirstName).ThenBy(c => c.LastName).ThenBy(c => c.Id)
            .Skip((page - 1) * pageSize)
            .Take(pageSize);

    private static Contact ToContact(ContactData c) => new(
        c.Id, c.FirstName, c.LastName, c.Email, c.Phone, c.Company, c.DoNotInvite, c.OptedOutAt, c.CreatedAt, c.UpdatedAt);

    private static string Normalize(string? email) => email?.Trim().ToLowerInvariant() ?? "";

    private static bool IsEmail(string email) =>
        email.Length is > 2 and <= 320 && System.Net.Mail.MailAddress.TryCreate(email, out var parsed) && parsed.Address == email;

    private static string? Cut(string? value, int max)
    {
        var trimmed = value?.Trim();
        return string.IsNullOrEmpty(trimmed) ? null : trimmed[..Math.Min(trimmed.Length, max)];
    }
}
