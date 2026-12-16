using System.Security.Cryptography;

namespace Sorteo360.Events.Core.Bingo;

public sealed record BingoCard(
    string Code,
    int?[][] Grid);

public sealed record BingoBall(
    int Number,
    char Letter,
    string Label);

/// <summary>Generador de cartones 5x5 y cantador criptográfico de Bingo 75 bolas (S16).</summary>
public static class BingoGame
{
    private static readonly char[] Letters = ['B', 'I', 'N', 'G', 'O'];

    public static BingoBall BallOf(int number)
    {
        var col = Math.Clamp((number - 1) / 15, 0, 4);
        var letter = Letters[col];
        return new BingoBall(number, letter, $"{letter}-{number}");
    }

    public static IReadOnlyList<BingoCard> GenerateCards(int count)
    {
        var safeCount = Math.Clamp(count, 1, 500);
        var cards = new List<BingoCard>(safeCount);

        for (var i = 0; i < safeCount; i++)
        {
            var grid = new int?[5][];
            for (var r = 0; r < 5; r++)
                grid[r] = new int?[5];

            for (var col = 0; col < 5; col++)
            {
                var start = col * 15 + 1;
                var columnPool = Enumerable.Range(start, 15).ToArray();
                RandomNumberGenerator.Shuffle(columnPool);
                for (var row = 0; row < 5; row++)
                    grid[row][col] = (row == 2 && col == 2) ? null : columnPool[row];
            }

            var code = $"BNG-{i + 1:0000}-{RandomNumberGenerator.GetInt32(1000, 9999)}";
            cards.Add(new BingoCard(code, grid));
        }

        return cards;
    }

    public static bool HasLine(BingoCard card, IReadOnlySet<int> called)
    {
        bool Marked(int r, int c) => card.Grid[r][c] is not int n || called.Contains(n);

        for (var r = 0; r < 5; r++)
            if (Enumerable.Range(0, 5).All(c => Marked(r, c)))
                return true;

        for (var c = 0; c < 5; c++)
            if (Enumerable.Range(0, 5).All(r => Marked(r, c)))
                return true;

        if (Enumerable.Range(0, 5).All(i => Marked(i, i)))
            return true;

        if (Enumerable.Range(0, 5).All(i => Marked(i, 4 - i)))
            return true;

        return false;
    }
}

public sealed class BingoCaller
{
    private readonly List<int> _remaining;
    private readonly List<BingoBall> _called = [];

    public BingoCaller()
    {
        var all = Enumerable.Range(1, 75).ToArray();
        RandomNumberGenerator.Shuffle(all);
        _remaining = [.. all];
    }

    /// <summary>Lo que se guarda para sobrevivir a un reinicio: el orden que falta y las bolas cantadas.</summary>
    public sealed record State(List<int> Remaining, List<int> Called);

    public State Snapshot() => new([.. _remaining], [.. _called.Select(b => b.Number)]);

    public static BingoCaller Restore(State state)
    {
        var caller = new BingoCaller();
        caller._remaining.Clear();
        caller._remaining.AddRange(state.Remaining);
        caller._called.AddRange(state.Called.Select(BingoGame.BallOf));
        return caller;
    }

    public IReadOnlyList<BingoBall> Called => _called;

    public int RemainingCount => _remaining.Count;

    public BingoBall? DrawNext()
    {
        if (_remaining.Count == 0)
            return null;

        var next = _remaining[^1];
        _remaining.RemoveAt(_remaining.Count - 1);
        var ball = BingoGame.BallOf(next);
        _called.Add(ball);
        return ball;
    }
}
