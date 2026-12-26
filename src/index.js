const express = require("express");
const bodyParser = require("body-parser");
const cors = require("cors");

const { PORT } = require("./config/server-config");
const apiRoutes = require("./routes/index");
const { connect, getStatus, isConnected } = require("./config/database-config");
const logger = require("./config/logger");

const app = express();
app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// Answer straight away while the database is down, instead of hanging.
app.use("/api", (req, res, next) => {
  if (isConnected()) return next();
  return res.status(503).json({
    success: false,
    message: "The database is not available right now",
    data: {},
    err: "The database is not available right now",
  });
});
app.use("/api", apiRoutes);

app.get("/ping", (req, res) => {
  res.status(200).json({
    status: "ok",
    message: "Server is up and running!",
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    database: getStatus(),
  });
});

app.get("/home", (req, res) => {
  res.send("<h1>Home</h1>");
});

const setupAndStartServer = function () {
  app.listen(PORT, function () {
    console.log(`Server started at PORT ${PORT}`);
    connect();
  });
};

// One-off: replace the placeholder books, then this is removed again.
require("mongoose").connection.once("connected", () =>
  require("./seeders/real-books-seeder")
    .seedRealBooks()
    .then((count) => console.log(`Replaced ${count} placeholder books`))
    .catch((error) => console.error(`No books were replaced: ${error.message}`))
);

setupAndStartServer();
