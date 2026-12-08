using CSharpFunctionalExtensions;
using Sorteo360.Events.Core.Errors;
using Sorteo360.Events.Core.Files;
using Sorteo360.Platform.Errors;
using Sorteo360.Platform.Files;

namespace Sorteo360.Events.Core.Branding;

/// <summary>Las clases de archivo de la biblioteca de diseño de una cuenta.</summary>
public static class AccountAssetKind
{
    /// <summary>Una tipografía (WOFF2, WOFF, OTF o TTF) para premios y ganadores.</summary>
    public const string Font = "font";

    /// <summary>Un marco PNG, WebP o JPEG que va encima de la pantalla del sorteo.</summary>
    public const string Frame = "frame";

    public static bool IsValid(string? kind) => kind is Font or Frame;
}

/// <summary>
/// Un archivo de la biblioteca de diseño de una cuenta: se sube una vez y lo usan todos sus
/// sorteos. La cuenta sale del archivo guardado (el filtro de cuenta lo aísla).
/// </summary>
public sealed record AccountAsset(
    Guid Id,
    string Kind,
    string Name,
    Guid StoredFileId,
    string ContentType,
    DateTimeOffset CreatedAt);

public sealed record UploadAccountAssetDto(
    string? Kind,
    string? Name,
    Stream Content,
    string FileName,
    string ContentType,
    Guid UploadedById);

public interface IAccountAssetRepository
{
    Task<Result<IReadOnlyList<AccountAsset>, BaseError>> ListAsync(CancellationToken cancellationToken);
    Task<UnitResult<BaseError>> AddAsync(AccountAsset asset, StoredFile file, CancellationToken cancellationToken);

    /// <summary>Lo quita de la biblioteca. Los bytes se quedan: un sorteo ya hecho puede seguir usándolos.</summary>
    Task<Result<bool, BaseError>> DeleteAsync(Guid id, DateTimeOffset now, CancellationToken cancellationToken);
}

public static class AccountAssetErrors
{
    public static BaseError Invalid(string message) => new(message, "ACCOUNT_ASSET_INVALID", ErrorKind.Invalid);
    public static BaseError NotFound() => new("El archivo no está en la biblioteca.", "ACCOUNT_ASSET_NOT_FOUND", ErrorKind.NotFound);
}

/// <summary>La biblioteca de tipografías y marcos de la cuenta actual.</summary>
public sealed class AccountAssetService
{
    public const int MaxNameLength = 80;

    private readonly IAccountAssetRepository _repository;
    private readonly IUploadPolicy _uploadPolicy;
    private readonly IFileStore _fileStore;
    private readonly TimeProvider _clock;

    public AccountAssetService(
        IAccountAssetRepository repository,
        IUploadPolicy uploadPolicy,
        IFileStore fileStore,
        TimeProvider clock)
    {
        _repository = repository;
        _uploadPolicy = uploadPolicy;
        _fileStore = fileStore;
        _clock = clock;
    }

    public Task<Result<IReadOnlyList<AccountAsset>, BaseError>> ListAsync(CancellationToken cancellationToken) =>
        _repository.ListAsync(cancellationToken);

    public async Task<Result<AccountAsset, BaseError>> UploadAsync(UploadAccountAssetDto dto, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(dto);

        if (!AccountAssetKind.IsValid(dto.Kind))
            return Result.Failure<AccountAsset, BaseError>(AccountAssetErrors.Invalid("El archivo debe ser una tipografía o un marco."));

        var name = string.IsNullOrWhiteSpace(dto.Name)
            ? Path.GetFileNameWithoutExtension(dto.FileName)
            : dto.Name.Trim();
        if (name.Length is 0 or > MaxNameLength)
            return Result.Failure<AccountAsset, BaseError>(AccountAssetErrors.Invalid($"El nombre debe tener entre 1 y {MaxNameLength} caracteres."));

        // Los bytes deciden: una "tipografía" que es un script no pasa.
        var inspected = dto.Kind == AccountAssetKind.Font
            ? await _uploadPolicy.InspectFontAsync(dto.Content, dto.FileName, dto.ContentType, cancellationToken)
            : await _uploadPolicy.InspectImageAsync(dto.Content, dto.FileName, dto.ContentType, cancellationToken);
        if (inspected.IsFailure)
            return Result.Failure<AccountAsset, BaseError>(inspected.Error);

        var contentType = inspected.Value.ContentType;
        StoredFileLocation location;
        try
        {
            location = await _fileStore.SaveAsync(dto.Content, dto.FileName, contentType, cancellationToken);
        }
        catch (FileStoreUnavailableException)
        {
            return Result.Failure<AccountAsset, BaseError>(FileErrors.FileStoreUnavailable());
        }

        var now = _clock.GetUtcNow();
        var file = new StoredFile(
            id: Guid.NewGuid(),
            provider: location.Provider,
            storageKey: location.StorageKey,
            fileName: dto.FileName,
            contentType: contentType,
            sizeBytes: location.SizeBytes,
            checksum: location.Checksum,
            missingSince: null,
            createdAt: now,
            createdById: dto.UploadedById);
        var asset = new AccountAsset(Guid.NewGuid(), dto.Kind!, name, file.Id, contentType, now);

        var added = await _repository.AddAsync(asset, file, cancellationToken);
        if (added.IsFailure)
        {
            await _fileStore.DiscardOrphanBytesAsync(location.StorageKey);
            return Result.Failure<AccountAsset, BaseError>(added.Error);
        }

        return asset;
    }

    public async Task<UnitResult<BaseError>> DeleteAsync(Guid id, CancellationToken cancellationToken)
    {
        var deleted = await _repository.DeleteAsync(id, _clock.GetUtcNow(), cancellationToken);
        if (deleted.IsFailure)
            return UnitResult.Failure(deleted.Error);
        return deleted.Value ? UnitResult.Success<BaseError>() : UnitResult.Failure(AccountAssetErrors.NotFound());
    }
}
