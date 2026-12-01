const {
  createServerlessHandler,
} = require("../api/dist-analytics/services/serverless.js");
const {
  AnalyticsServiceModule,
} = require("../api/dist-analytics/services/analytics.module.js");

module.exports = createServerlessHandler(AnalyticsServiceModule, "analytics");
