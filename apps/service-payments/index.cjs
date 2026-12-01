const {
  createServerlessHandler,
} = require("../api/dist-payments/services/serverless.js");
const {
  PaymentsServiceModule,
} = require("../api/dist-payments/services/payments.module.js");

module.exports = createServerlessHandler(PaymentsServiceModule, "payments");
