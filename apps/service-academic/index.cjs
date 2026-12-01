const {
  createServerlessHandler,
} = require("../api/dist-academic/services/serverless.js");
const {
  AcademicServiceModule,
} = require("../api/dist-academic/services/academic.module.js");

module.exports = createServerlessHandler(AcademicServiceModule, "academic");
