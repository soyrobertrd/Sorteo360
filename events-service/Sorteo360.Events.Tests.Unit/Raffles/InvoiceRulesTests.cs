using Shouldly;
using Sorteo360.Events.Core.Invoices;

namespace Sorteo360.Events.Tests.Unit.Raffles;

public sealed class InvoiceRulesTests
{
    private static readonly InvoiceSubmissionInput Valid = new(
        " b0100000123 ", 4850.50m, "María Pérez", "001-1234567-8", "+1 (809) 555-0101", "MARIA@x.com", true);

    [Fact]
    public void Validate_NormalizesNcfCedulaPhoneAndEmail()
    {
        var (errors, invoice) = InvoiceRules.Validate(Valid, Guid.NewGuid(), DateTimeOffset.UtcNow);

        errors.ShouldBeEmpty();
        invoice.ShouldNotBeNull();
        (invoice.Ncf, invoice.Cedula, invoice.Phone, invoice.Email)
            .ShouldBe(("B0100000123", "00112345678", "8095550101", "maria@x.com"));
        invoice.TrackingCode.Length.ShouldBe(14);
    }

    [Fact]
    public void Validate_ReportsEveryBadField()
    {
        var (errors, invoice) = InvoiceRules.Validate(
            new InvoiceSubmissionInput("=1+1", 10.001m, " ", "123", "555", "sin-arroba", false),
            Guid.NewGuid(),
            DateTimeOffset.UtcNow);

        invoice.ShouldBeNull();
        errors.Keys.Order().ShouldBe(["amount", "cedula", "consentAccepted", "email", "fullName", "ncf", "phone"]);
    }
}
