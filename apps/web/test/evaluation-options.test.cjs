/* eslint-disable @typescript-eslint/no-require-imports -- Node runs this test directly. */
const assert = require("node:assert/strict");
const { test } = require("node:test");
const {
  MAX_OPTIONS,
  MIN_OPTIONS,
  addOption,
  canAddOption,
  canRemoveOption,
  chooseCorrect,
  correctField,
  newQuestion,
  optionField,
  questionErrors,
  questionPayload,
  removeOption,
} = require("../src/features/lms/evaluation-options.ts");

const withOptions = (count) => {
  let q = newQuestion(0);
  while (q.options.length < count) q = addOption(q);
  return q;
};
const reader = (q, texts) => {
  const values = new Map(
    q.options.map((key, i) => [optionField(q.key, key), texts[i] ?? ""]),
  );
  return (field) => values.get(field) ?? "";
};

test("matches the 2 to 6 options the API accepts", () => {
  assert.equal(MIN_OPTIONS, 2);
  assert.equal(MAX_OPTIONS, 6);
});

test("each question starts with 2 options and no correct answer", () => {
  const q = newQuestion(3);
  assert.equal(q.key, 3);
  assert.deepEqual(q.options, [0, 1]);
  assert.equal(q.correct, null);
});

test("adds options up to a maximum of 6", () => {
  const q = withOptions(6);
  assert.equal(q.options.length, 6);
  assert.equal(canAddOption(q), false);
  assert.equal(addOption(q), q);
  assert.equal(new Set(q.options).size, 6);
});

test("options 1 and 2 cannot be removed, so there are never fewer than 2", () => {
  assert.equal(canRemoveOption(0), false);
  assert.equal(canRemoveOption(1), false);
  assert.equal(canRemoveOption(2), true);
  const q = newQuestion(0);
  assert.equal(removeOption(q, q.options[0]), q);
  assert.equal(removeOption(q, q.options[1]), q);
  const three = withOptions(3);
  assert.equal(removeOption(three, three.options[1]), three);
});

test("removing an option keeps the order and never reuses its key", () => {
  const q = withOptions(4);
  const removed = removeOption(q, q.options[2]);
  assert.deepEqual(removed.options, [q.options[0], q.options[1], q.options[3]]);
  const added = addOption(removed);
  assert.equal(added.options.length, 4);
  assert.ok(!q.options.includes(added.options[3]));
});

test("removing the correct option resets the correct answer", () => {
  const q = chooseCorrect(withOptions(4), 2);
  assert.equal(q.correct, 2);
  const removed = removeOption(q, 2);
  assert.equal(removed.correct, null);
  assert.deepEqual(questionErrors(removed, reader(removed, ["a", "b", "d"])), [
    [correctField(0), "Selecciona la respuesta correcta."],
  ]);
});

test("removing another option keeps the correct answer and its new position", () => {
  const q = chooseCorrect(withOptions(5), 4);
  const removed = removeOption(q, 2);
  assert.equal(removed.correct, 4);
  const payload = questionPayload(
    removed,
    "Enunciado",
    reader(removed, ["a", "b", "d", "e"]),
  );
  assert.deepEqual(payload, {
    text: "Enunciado",
    options: ["a", "b", "d", "e"],
    correctIndex: 3,
  });
});

test("only existing options can be chosen as correct", () => {
  const q = newQuestion(0);
  assert.equal(chooseCorrect(q, 1).correct, 1);
  assert.equal(chooseCorrect(q, 5).correct, null);
  assert.equal(chooseCorrect(chooseCorrect(q, 1), null).correct, null);
});

test("validation reports empty options and a missing correct answer", () => {
  const q = withOptions(3);
  assert.deepEqual(questionErrors(q, reader(q, ["HTTP", "  ", ""])), [
    [optionField(0, 1), "Escribe el texto de la opción 2."],
    [optionField(0, 2), "Escribe el texto de la opción 3."],
    [correctField(0), "Selecciona la respuesta correcta."],
  ]);
});

test("validation reports repeated options, which the API rejects", () => {
  const q = chooseCorrect(withOptions(3), 0);
  assert.deepEqual(questionErrors(q, reader(q, ["HTTP", "HTTPS", " HTTP "])), [
    [
      optionField(0, 2),
      "La opción 3 repite la opción 1. Escribe un texto distinto.",
    ],
  ]);
});

test("a complete question passes validation and keeps the API format", () => {
  const q = chooseCorrect(withOptions(6), 1);
  const texts = ["a", "b", "c", "d", "e", "f"];
  assert.deepEqual(questionErrors(q, reader(q, texts)), []);
  assert.deepEqual(questionPayload(q, "¿Cuál?", reader(q, texts)), {
    text: "¿Cuál?",
    options: texts,
    correctIndex: 1,
  });
});
