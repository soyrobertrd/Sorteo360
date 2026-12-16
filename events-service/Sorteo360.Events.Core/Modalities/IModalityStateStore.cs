namespace Sorteo360.Events.Core.Modalities;

/// <summary>
/// Dónde sobreviven al reinicio los estados de las dinámicas (pozo, PIN, talonario, amigo secreto,
/// interruptores por cuenta). Una fila por <c>(kind, key)</c> con el JSON del estado.
/// </summary>
public interface IModalityStateStore
{
    Task<string?> GetAsync(string kind, string key, CancellationToken cancellationToken);

    Task SaveAsync(string kind, string key, string json, DateTimeOffset now, CancellationToken cancellationToken);

    Task DeleteAsync(string kind, string key, CancellationToken cancellationToken);
}
