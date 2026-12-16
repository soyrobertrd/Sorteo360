using Shouldly;
using Sorteo360.Events.Core.Trivia;

namespace Sorteo360.Events.Tests.Unit.Trivia;

public sealed class TriviaEvaluatorTests
{
    [Fact]
    public void FilterWinners_IncludesOnlyPassingSubmissions()
    {
        var questions = new[]
        {
            new TriviaQuestion("q1", "¿Capital de RD?", ["Santiago", "Santo Domingo"], 1),
            new TriviaQuestion("q2", "¿Año del roadmap?", ["2026", "2027"], 1),
        };

        var submissions = new[]
        {
            new TriviaSubmission("Ana Pérez", "ana@ejemplo.com", null, null, new Dictionary<string, int> { ["q1"] = 1, ["q2"] = 1 }),
            new TriviaSubmission("Luis Gómez", "luis@ejemplo.com", null, null, new Dictionary<string, int> { ["q1"] = 1, ["q2"] = 0 }),
            new TriviaSubmission("María Cruz", "maria@ejemplo.com", null, null, new Dictionary<string, int> { ["q1"] = 0, ["q2"] = 0 }),
        };

        var allCorrect = TriviaEvaluator.FilterWinners(questions, submissions);
        allCorrect.Count.ShouldBe(1);
        allCorrect[0].Submission.FullName.ShouldBe("Ana Pérez");

        var atLeastOne = TriviaEvaluator.FilterWinners(questions, submissions, minCorrect: 1);
        atLeastOne.Count.ShouldBe(2);
    }
}
