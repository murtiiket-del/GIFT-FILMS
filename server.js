
const express = require("express");
const cors = require("cors");

const app = express();

app.use(cors({
  origin: "https://murtiiket-del.github.io"
}));

app.use(express.json());

app.get("/", (req, res) => {
  res.send("GIFT FILMS Backend is running!");
});

app.get("/health", (req, res) => {
  res.json({
    status: "online",
    service: "GIFT FILMS"
  });
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`GIFT FILMS server running on port ${PORT}`);
});

