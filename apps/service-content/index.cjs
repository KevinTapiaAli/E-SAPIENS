const {
  createServerlessHandler,
} = require("../api/dist-content/services/serverless.js");
const {
  ContentServiceModule,
} = require("../api/dist-content/services/content.module.js");

module.exports = createServerlessHandler(ContentServiceModule, "content");
