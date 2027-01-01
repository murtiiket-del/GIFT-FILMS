
const express = require("express");
const cors = require("cors");
const { google } = require("googleapis");
const crypto = require("crypto");

const app = express();

app.use(cors({
  origin: "https://murtiiket-del.github.io"
}));

app.use(express.json());

const PORT = process.env.PORT || 3000;

const REDIRECT_URI =
  "https://gift-films.onrender.com/oauth2callback";

const oauth2Client = new google.auth.OAuth2(
  process.env.GOOGLE_CLIENT_ID,
  process.env.GOOGLE_CLIENT_SECRET,
  REDIRECT_URI
);

let loginState = null;

app.get("/", (req, res) => {
  res.send("GIFT FILMS Backend is running!");
});

app.get("/health", (req, res) => {
  res.json({
    status: "online",
    service: "GIFT FILMS"
  });
});

// START GOOGLE DRIVE AUTHORIZATION
app.get("/auth/google", (req, res) => {
  loginState = crypto.randomBytes(24).toString("hex");

  const url = oauth2Client.generateAuthUrl({
    access_type: "offline",
    prompt: "consent",
    scope: [
      "https://www.googleapis.com/auth/drive.file"
    ],
    state: loginState
  });

  res.redirect(url);
});

// GOOGLE OAUTH CALLBACK
app.get("/oauth2callback", async (req, res) => {
  try {
    if (!loginState || req.query.state !== loginState) {
      return res.status(403).send("Invalid authorization state.");
    }

    loginState = null;

    const { tokens } = await oauth2Client.getToken(
      req.query.code
    );

    if (!tokens.refresh_token) {
      return res.status(400).send(
        "Refresh token hin argamne. Authorization irra deebi'i."
      );
    }

    res.send(`
      <h2>GIFT FILMS Google Drive Authorization</h2>
      <p>Authorization milkaa'eera.</p>
      <p>Refresh token argameera. Iccitii kana nama biraatti hin ergin.</p>
      <p>Render Environment Variables keessatti kuusi.</p>
    `);

    console.log("Google Drive authorization successful.");

  } catch (error) {
    console.error("Google OAuth error:", error.message);
    res.status(500).send("Google authorization failed.");
  }
});

app.listen(PORT, () => {
  console.log("GIFT FILMS server running on port " + PORT);
});
