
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

function createState() {
  const payload = Buffer.from(
    `${Date.now()}:${crypto.randomBytes(24).toString("hex")}`
  ).toString("base64url");

  const signature = crypto
    .createHmac("sha256", process.env.GOOGLE_CLIENT_SECRET)
    .update(payload)
    .digest("base64url");

  return `${payload}.${signature}`;
}

function verifyState(state) {
  if (typeof state !== "string") return false;

  const parts = state.split(".");
  if (parts.length !== 2) return false;

  const [payload, signature] = parts;

  const expected = crypto
    .createHmac("sha256", process.env.GOOGLE_CLIENT_SECRET)
    .update(payload)
    .digest("base64url");

  const a = Buffer.from(signature);
  const b = Buffer.from(expected);

  if (a.length !== b.length) return false;
  if (!crypto.timingSafeEqual(a, b)) return false;

  try {
    const decoded = Buffer.from(payload, "base64url").toString();
    const issuedAt = Number(decoded.split(":")[0]);

    return Number.isFinite(issuedAt) &&
      Date.now() - issuedAt <= 10 * 60 * 1000 &&
      issuedAt <= Date.now() + 60000;
  } catch {
    return false;
  }
}

app.get("/", (req, res) => {
  res.send("GIFT FILMS Backend is running!");
});

app.get("/health", (req, res) => {
  res.json({
    status: "online",
    service: "GIFT FILMS"
  });
});

app.get("/auth/google", (req, res) => {
  if (!process.env.GOOGLE_CLIENT_ID ||
      !process.env.GOOGLE_CLIENT_SECRET) {
    return res.status(500).send("Google credentials are missing.");
  }

  const url = oauth2Client.generateAuthUrl({
    access_type: "offline",
    prompt: "consent",
    scope: ["https://www.googleapis.com/auth/drive.file"],
    state: createState()
  });

  res.redirect(url);
});

app.get("/oauth2callback", async (req, res) => {
  try {
    if (!verifyState(req.query.state)) {
      return res.status(403).send("Authorization state is invalid or expired.");
    }

    if (!req.query.code) {
      return res.status(400).send("Google authorization code is missing.");
    }

    const { tokens } = await oauth2Client.getToken(req.query.code);

    if (!tokens.refresh_token) {
      return res.status(400).send(
        "Refresh token hin argamne. Authorization irra deebi'i."
      );
    }

    const safeToken = tokens.refresh_token.replace(
      /[&<>"']/g,
      char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
      })[char]
    );

    res.send(`
      <h2>GIFT FILMS Authorization</h2>
      <p>Authorization milkaa'eera.</p>
      <p>Refresh Token kee kana koppii godhi, Render Environment keessatti kuusi.</p>
      <textarea readonly rows="5" style="width:100%">${safeToken}</textarea>
      <p>Iccitii kana nama biraatti hin qoodin.</p>
    `);

  } catch (error) {
    console.error("Google OAuth error:", error.message);
    res.status(500).send("Google authorization failed.");
  }
});

app.listen(PORT, () => {
  console.log("GIFT FILMS server running on port " + PORT);
});
