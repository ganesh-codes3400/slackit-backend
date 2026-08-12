import swaggerAutogen from "swagger-autogen";

const doc = {
  openapi: "3.0.0",

  info: {
    title: "SlackIt API",
    description: "SlackIt Backend APIs",
    version: "1.0.0",
  },

  servers: [
    {
      url: "http://localhost:5000",
    },
  ],

  components: {
    securitySchemes: {
      bearerAuth: {
        type: "http",
        scheme: "bearer",
        bearerFormat: "JWT",
      },
    },
  },

  security: [
    {
      bearerAuth: [],
    },
  ],
};

const outputFile = "./src/swagger-output.json";
const endpointsFiles = ["./src/app.js"];

swaggerAutogen({ openapi: "3.0.0" })(
  outputFile,
  endpointsFiles,
  doc
);