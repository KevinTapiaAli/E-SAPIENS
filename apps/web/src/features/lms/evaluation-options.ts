// Answer options of a question in the "Publicar evaluación" form.
// The API accepts from 2 to 6 options per question (evaluation.dto.ts).
export const MIN_OPTIONS = 2;
export const MAX_OPTIONS = 6;

export type QuestionDraft = {
  key: number;
  /** Stable keys of the options, in display order. */
  options: number[];
  /** Key of the correct option, or null while none is chosen. */
  correct: number | null;
  /** Next option key, so a removed key is never reused. */
  next: number;
};

export function newQuestion(key: number): QuestionDraft {
  return { key, options: [0, 1], correct: null, next: 2 };
}

export function canAddOption(question: QuestionDraft) {
  return question.options.length < MAX_OPTIONS;
}

/** Options 1 and 2 are mandatory; options 3 to 6 can be removed. */
export function canRemoveOption(index: number) {
  return index >= MIN_OPTIONS;
}

export function addOption(question: QuestionDraft): QuestionDraft {
  if (!canAddOption(question)) return question;
  return {
    ...question,
    options: [...question.options, question.next],
    next: question.next + 1,
  };
}

export function removeOption(
  question: QuestionDraft,
  optionKey: number,
): QuestionDraft {
  const index = question.options.indexOf(optionKey);
  if (!canRemoveOption(index) || question.options.length <= MIN_OPTIONS)
    return question;
  return {
    ...question,
    options: question.options.filter((key) => key !== optionKey),
    correct: question.correct === optionKey ? null : question.correct,
  };
}

export function chooseCorrect(
  question: QuestionDraft,
  optionKey: number | null,
): QuestionDraft {
  return {
    ...question,
    correct:
      optionKey !== null && question.options.includes(optionKey)
        ? optionKey
        : null,
  };
}

export const optionField = (questionKey: number, optionKey: number) =>
  `option-${questionKey}-${optionKey}`;
export const correctField = (questionKey: number) => `correct-${questionKey}`;
export const emptyOptionMessage = (index: number) =>
  `Escribe el texto de la opción ${index + 1}.`;
export const missingCorrectMessage = "Selecciona la respuesta correcta.";

/** Field errors of one question, in display order, as [field, message]. */
export function questionErrors(
  question: QuestionDraft,
  read: (field: string) => string,
): [string, string][] {
  const errors: [string, string][] = [];
  const seen = new Map<string, number>();
  question.options.forEach((optionKey, index) => {
    const field = optionField(question.key, optionKey);
    const text = read(field).trim();
    if (!text) errors.push([field, emptyOptionMessage(index)]);
    else if (seen.has(text))
      errors.push([
        field,
        `La opción ${index + 1} repite la opción ${(seen.get(text) ?? 0) + 1}. Escribe un texto distinto.`,
      ]);
    else seen.set(text, index);
  });
  if (question.correct === null || !question.options.includes(question.correct))
    errors.push([correctField(question.key), missingCorrectMessage]);
  return errors;
}

/** Question in the format the API expects. */
export function questionPayload(
  question: QuestionDraft,
  text: unknown,
  read: (field: string) => string,
) {
  return {
    text,
    options: question.options.map((optionKey) =>
      read(optionField(question.key, optionKey)),
    ),
    correctIndex:
      question.correct === null
        ? -1
        : question.options.indexOf(question.correct),
  };
}
