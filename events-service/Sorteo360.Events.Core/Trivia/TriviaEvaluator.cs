namespace Sorteo360.Events.Core.Trivia;

public sealed record TriviaQuestion(
    string Id,
    string Prompt,
    IReadOnlyList<string> Options,
    int CorrectOptionIndex);

public sealed record TriviaSubmission(
    string FullName,
    string? Email,
    string? Phone,
    string? Company,
    IReadOnlyDictionary<string, int> Answers);

public sealed record TriviaEvaluation(
    TriviaSubmission Submission,
    int CorrectCount,
    int TotalQuestions,
    bool Passed);

/// <summary>Evaluador de trivia para filtrar acertantes antes de entrar al bombo (S13).</summary>
public static class TriviaEvaluator
{
    public static TriviaEvaluation Evaluate(
        IReadOnlyList<TriviaQuestion> questions,
        TriviaSubmission submission,
        int? minCorrect = null)
    {
        var required = Math.Clamp(minCorrect ?? questions.Count, 1, Math.Max(1, questions.Count));
        var correct = 0;

        foreach (var q in questions)
        {
            if (submission.Answers.TryGetValue(q.Id, out var chosen) && chosen == q.CorrectOptionIndex)
                correct++;
        }

        return new TriviaEvaluation(submission, correct, questions.Count, Passed: correct >= required);
    }

    public static IReadOnlyList<TriviaEvaluation> FilterWinners(
        IReadOnlyList<TriviaQuestion> questions,
        IReadOnlyList<TriviaSubmission> submissions,
        int? minCorrect = null) =>
        submissions
            .Where(s => !string.IsNullOrWhiteSpace(s.FullName))
            .Select(s => Evaluate(questions, s, minCorrect))
            .Where(e => e.Passed)
            .ToList();
}
