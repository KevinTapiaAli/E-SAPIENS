const {
  createServerlessHandler,
} = require("../api/dist-identity/services/serverless.js");
const {
  IdentityServiceModule,
} = require("../api/dist-identity/services/identity.module.js");

module.exports = createServerlessHandler(IdentityServiceModule, "identity");
