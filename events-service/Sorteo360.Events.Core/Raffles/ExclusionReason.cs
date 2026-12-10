namespace Sorteo360.Events.Core.Raffles;

/// <summary>
/// Por qué un asistente no entra al bombo. El valor es el mismo en el JSON y en la fila congelada;
/// la restricción de la base admite además motivos heredados que ya no se escriben.
/// </summary>
public static class ExclusionReason
{
    /// <summary>Alguien lo sacó a mano.</summary>
    public const string ManuallyExcluded = "manually_excluded";

    /// <summary>En el orden en que se informan.</summary>
    public static readonly IReadOnlyList<string> InEvaluationOrder = [ManuallyExcluded];
}
