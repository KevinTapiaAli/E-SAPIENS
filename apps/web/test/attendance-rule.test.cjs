/* eslint-disable @typescript-eslint/no-require-imports -- Node runs this test directly. */
const assert = require("node:assert/strict");
const { test } = require("node:test");
const {
  attendancePercent,
  attendanceSummary,
  formatPercent,
} = require("../src/features/attendance/attendance-rule.ts");
const api = require("../../api/src/modules/academic/attendance-rule.ts");

const cases = [
  { attended: 0, finished: 0, justified: 0 },
  { attended: 0, finished: 2, justified: 2 },
  { attended: 3, finished: 4, justified: 0 },
  { attended: 2, finished: 4, justified: 1 },
  { attended: 1, finished: 3, justified: 0 },
  { attended: 5, finished: 5, justified: 0 },
];

test("matches the API rule: (presente + tarde) / (finalizadas − justificadas)", () => {
  for (const c of cases)
    assert.equal(
      attendancePercent(c),
      api.attendancePercent(c),
      JSON.stringify(c),
    );
  assert.equal(
    attendancePercent({ attended: 2, finished: 4, justified: 1 }),
    66.7,
  );
});

test("shows 'Sin clases aún' when the denominator is 0", () => {
  assert.equal(formatPercent(null), "Sin clases aún");
  assert.deepEqual(
    attendanceSummary({ attended: 0, finished: 0, justified: 0 }),
    {
      percent: "Sin clases aún",
      detail: null,
    },
  );
  assert.equal(
    attendanceSummary({ attended: 0, finished: 2, justified: 2 }).percent,
    "Sin clases aún",
  );
});

test("summarizes countable and justified classes", () => {
  const s = attendanceSummary({ attended: 2, finished: 4, justified: 1 });
  assert.match(s.percent, /^66[,.]7 %$/);
  assert.equal(s.detail, "2 de 3 clases computables · 1 justificada");
  assert.equal(
    attendanceSummary({ attended: 3, finished: 5, justified: 2 }).detail,
    "3 de 3 clases computables · 2 justificadas",
  );
  assert.equal(
    attendanceSummary({ attended: 3, finished: 4, justified: 0 }).detail,
    "3 de 4 clases computables",
  );
});
