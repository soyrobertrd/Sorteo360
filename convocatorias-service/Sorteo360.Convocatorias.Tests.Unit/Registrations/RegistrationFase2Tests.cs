using System.Text.Json;
using Shouldly;
using Sorteo360.Convocatorias.Core.Registrations;
using Sorteo360.Convocatorias.Core.Templates;

namespace Sorteo360.Convocatorias.Tests.Unit.Registrations;

public sealed class RegistrationFase2Tests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 21, 12, 0, 0, TimeSpan.Zero);

    [Fact]
    public void TemplateKey_RegistrationReminder_HasExpectedValue()
    {
        TemplateKey.RegistrationReminder.ShouldBe("registration_reminder");
    }

    [Theory]
    [InlineData(RegistrationApprovalStatus.PendingApproval, RegistrationApprovalStatus.Approved, true)]
    [InlineData(RegistrationApprovalStatus.PendingApproval, RegistrationApprovalStatus.Rejected, true)]
    [InlineData(RegistrationApprovalStatus.Approved, RegistrationApprovalStatus.Approved, true)]
    [InlineData(RegistrationApprovalStatus.Rejected, RegistrationApprovalStatus.Rejected, true)]
    [InlineData(RegistrationApprovalStatus.Approved, RegistrationApprovalStatus.Rejected, false)]
    [InlineData(RegistrationApprovalStatus.Rejected, RegistrationApprovalStatus.Approved, false)]
    [InlineData(RegistrationApprovalStatus.Approved, RegistrationApprovalStatus.PendingApproval, false)]
    [InlineData("unknown", RegistrationApprovalStatus.Approved, false)]
    public void ApprovalStatus_CanTransition_FollowsRules(string current, string target, bool expected)
    {
        RegistrationApprovalStatus.CanTransition(current, target).ShouldBe(expected);
    }

    [Fact]
    public void Registration_DefaultStatuses_AreBackwardCompatible()
    {
        var registration = CreateRegistration();

        registration.ApprovalStatus.ShouldBe(RegistrationApprovalStatus.Approved);
        registration.RsvpStatus.ShouldBe(RegistrationRsvpStatus.NoResponse);
        registration.ParticipantType.ShouldBe("general");
        registration.CustomAnswersJson.ShouldBe("{}");
        registration.IsApprovedForDoor.ShouldBeTrue();
        registration.ShouldReceiveReminder.ShouldBeTrue();
    }

    [Fact]
    public void Registration_PendingApprovalOrRsvpNo_ControlsDoorAndReminders()
    {
        var pending = CreateRegistration() with
        {
            ApprovalStatus = RegistrationApprovalStatus.PendingApproval,
        };
        pending.IsApprovedForDoor.ShouldBeFalse();
        pending.ShouldReceiveReminder.ShouldBeFalse();

        var declined = CreateRegistration() with
        {
            ApprovalStatus = RegistrationApprovalStatus.Approved,
            RsvpStatus = RegistrationRsvpStatus.No,
        };
        declined.IsApprovedForDoor.ShouldBeTrue();
        declined.ShouldReceiveReminder.ShouldBeFalse();
    }

    [Fact]
    public void FormValidator_ConditionalRequiredVisible_FailsWhenMissing()
    {
        var fields = DietaryFields();
        var answers = new Dictionary<string, object?>
        {
            ["dietary_restriction"] = "otra",
        };

        var result = RegistrationFormValidator.Validate(fields, answers);

        result.IsValid.ShouldBeFalse();
        result.ErrorCode.ShouldBe(RegistrationFormValidator.ErrorFieldRequired);
        result.Field.ShouldBe("dietary_other");
    }

    [Fact]
    public void FormValidator_ConditionalHiddenField_IsSilentlyIgnored()
    {
        var fields = DietaryFields();
        var answers = new Dictionary<string, object?>
        {
            ["dietary_restriction"] = "vegana",
            ["dietary_other"] = "should be dropped",
        };

        var result = RegistrationFormValidator.Validate(fields, answers);

        result.IsValid.ShouldBeTrue();
        result.NormalizedJson.ShouldContain("vegana");
        result.NormalizedJson.ShouldNotContain("dietary_other");
    }

    [Fact]
    public void FormValidator_UnknownField_Fails()
    {
        var fields = DietaryFields();
        var answers = new Dictionary<string, object?>
        {
            ["hacker_field"] = "value",
        };

        var result = RegistrationFormValidator.Validate(fields, answers);

        result.IsValid.ShouldBeFalse();
        result.ErrorCode.ShouldBe(RegistrationFormValidator.ErrorFieldUnknown);
        result.Field.ShouldBe("hacker_field");
    }

    [Fact]
    public void FormValidator_InvalidSelectOption_Fails()
    {
        var fields = DietaryFields();
        var answers = new Dictionary<string, object?>
        {
            ["dietary_restriction"] = "kryptonita",
        };

        var result = RegistrationFormValidator.Validate(fields, answers);

        result.IsValid.ShouldBeFalse();
        result.ErrorCode.ShouldBe(RegistrationFormValidator.ErrorFieldInvalid);
        result.Field.ShouldBe("dietary_restriction");
    }

    [Fact]
    public void FormValidator_NoAnswers_WithOptionalFields_Succeeds()
    {
        var fields = DietaryFields();

        var result = RegistrationFormValidator.Validate(fields, null);

        result.IsValid.ShouldBeTrue();
        result.NormalizedJson.ShouldBe("{}");
    }

    [Fact]
    public void FormValidator_ConditionalRequiredVisible_SucceedsWhenProvided()
    {
        var fields = DietaryFields();
        var answers = new Dictionary<string, object?>
        {
            ["dietary_restriction"] = "otra",
            ["dietary_other"] = "Sin lactosa",
        };

        var result = RegistrationFormValidator.Validate(fields, answers);

        result.IsValid.ShouldBeTrue();
        result.NormalizedJson.ShouldContain("otra");
        result.NormalizedJson.ShouldContain("Sin lactosa");
    }

    private static IReadOnlyList<RegistrationFormField> DietaryFields() =>
    [
        new RegistrationFormField
        {
            Key = "dietary_restriction",
            Label = "Restricción alimentaria",
            Type = "select",
            Required = false,
            Options = ["ninguna", "vegetariana", "vegana", "sin_gluten", "otra"],
        },
        new RegistrationFormField
        {
            Key = "dietary_other",
            Label = "Especifique otra restricción",
            Type = "text",
            Required = true,
            MaxLength = 200,
            VisibleWhen = new FieldVisibilityCondition
            {
                Field = "dietary_restriction",
                Operator = "eq",
                Value = JsonDocument.Parse("\"otra\"").RootElement.Clone(),
            },
        },
    ];

    private static Registration CreateRegistration() => new(
        Guid.NewGuid(),
        Guid.NewGuid(),
        null,
        "Ana",
        "Perez",
        "ana@example.com",
        "ana@example.com",
        null,
        null,
        null,
        null,
        "SORTEO360-2026-0001",
        "qr-code-token",
        false,
        null,
        null,
        Now,
        Now);
}
