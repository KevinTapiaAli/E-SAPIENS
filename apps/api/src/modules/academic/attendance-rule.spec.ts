import {
  attendancePercent,
  attendancePercentSql,
  attendedSql,
  justifiedSql,
  validAttendanceSql,
} from './attendance-rule';

describe('regla de asistencia', () => {
  it('cuenta presente y tarde sobre las sesiones finalizadas', () => {
    expect(attendancePercent({ attended: 6, finished: 8, justified: 0 })).toBe(
      75,
    );
  });

  it('no penaliza la falta justificada', () => {
    // 6 asistidas, 1 justificada: 6 / (8 − 1) = 85,7 %.
    expect(attendancePercent({ attended: 6, finished: 8, justified: 1 })).toBe(
      85.7,
    );
  });

  it('devuelve null sin clases que contar', () => {
    expect(
      attendancePercent({ attended: 0, finished: 0, justified: 0 }),
    ).toBeNull();
    expect(
      attendancePercent({ attended: 0, finished: 2, justified: 2 }),
    ).toBeNull();
  });

  it('redondea a un decimal', () => {
    expect(attendancePercent({ attended: 2, finished: 3, justified: 0 })).toBe(
      66.7,
    );
  });

  it('genera SQL con registro válido, asistidas y justificadas', () => {
    expect(validAttendanceSql('x')).toBe(
      "(x.verificado_por IS NOT NULL OR x.fuente::text IN ('meet','zoom'))",
    );
    expect(attendedSql()).toContain("a.estado IN ('presente','tarde')");
    expect(justifiedSql()).toContain("a.estado='justificado'");
    expect(attendancePercentSql('p', 'f', 'j')).toBe(
      'round((100.0*p/nullif(f-j,0))::numeric,1)::float8',
    );
  });
});
