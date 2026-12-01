const {
  createServerlessHandler,
} = require("../api/dist-gateway/services/serverless.js");
const { AppModule } = require("../api/dist-gateway/app.module.js");

module.exports = createServerlessHandler(AppModule, "gateway");
