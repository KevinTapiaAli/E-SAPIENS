const { default: unitConfig } = require('./jest.config.ts');

module.exports = {
  ...unitConfig,
  testRegex: '(?:\\.spec|\\.e2e-spec)\\.ts$',
  coverageDirectory: './coverage/combined',
  coverageReporters: ['text-summary', 'json-summary', 'html'],
  coverageThreshold: { global: { lines: 71 } },
};
