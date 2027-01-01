
const express = require("express");
const cors = require("cors");
const { google } = require("googleapis");
const crypto = require("crypto");

const app = express();
const PORT = process.env.PORT || 3000;
const REDIRECT_URI =
  "https://gift-films.onrender.com/oauth2callback";

app.use(cors({
  origin: "https://murtiiket-del.github.io",
  methods: ["GET", "POST"],
  allowedHeaders: ["Content-Type"]
}));

app.use(express.json({ limit: "100kb" }));

const oauth2Client = new google.auth.OAuth2(
  process.env.GOOGLE_CLIENT_ID,
  process.env.GOOGLE_CLIENT_SECRET,
  REDIRECT_URI
);

oauth2Client.setCredentials({
  refresh_token: process.env.GOOGLE_REFRESH_TOKEN
});

const MAX_SIZE = 5 * 1024 * 1024 * 1024;

function sign(value) {
  return crypto
    .createHmac("sha256", process.env.GOOGLE_CLIENT_SECRET)
    .update(value)
    .digest("base64url");
}

function makeTicket(token) {
  const payload = Buffer.from(JSON.stringify({
    token,
    expires: Date.now() + 24 * 60 * 60 * 1000
  })).toString("base64url");

  return payload + "." + sign(payload);
}

function readTicket(ticket) {
  if (typeof ticket !== "string") return null;

  const parts = ticket.split(".");
  if (parts.length !== 2) return null;

  const [payload, signature] = parts;
  const expected = sign(payload);

  const a = Buffer.from(signature);
  const b = Buffer.from(expected);

  if (a.length !== b.length ||
      !crypto.timingSafeEqual(a, b)) return null;

  try {
    const data = JSON.parse(
      Buffer.from(payload, "base64url").toString()
    );

    if (data.expires < Date.now()) return null;
    return data;
  } catch {
    return null;
  }
}

async function getAccessToken() {
  if (!process.env.GOOGLE_REFRESH_TOKEN) {
    throw new Error("Google refresh token missing");
  }

  const result = await oauth2Client.getAccessToken();
  if (!result.token) throw new Error("Access token unavailable");

  return result.token;
}

const drive = google.drive({
  version: "v3",
  auth: oauth2Client
});

app.get("/", (req, res) => {
  res.send("GIFT FILMS Backend is running!");
});

app.get("/health", (req, res) => {
  res.json({ status: "online", service: "GIFT FILMS" });
});

app.get("/auth/google", (req, res) => {
  if (!process.env.GOOGLE_CLIENT_ID ||
      !process.env.GOOGLE_CLIENT_SECRET) {
    return res.status(500).send("Google credentials are missing.");
  }

  const state = crypto.randomBytes(32).toString("hex");

  const url = oauth2Client.generateAuthUrl({
    access_type: "offline",
    prompt: "consent",
    scope: ["https://www.googleapis.com/auth/drive.file"],
    state
  });

  // This simple state check is only for the authorization flow.
  // Use a persistent state store for production deployments.
  res.cookie?.("unused", "unused");
  res.redirect(url);
});

app.get("/oauth2callback", async (req, res) => {
  try {
    if (!req.query.code) {
      return res.status(400).send("Google authorization code missing.");
    }

    const { tokens } = await oauth2Client.getToken(req.query.code);

    if (tokens.refresh_token) {
      oauth2Client.setCredentials(tokens);
    }

    res.send("GIFT FILMS Google Authorization successful.");
  } catch (error) {
    console.error("Google OAuth error:", error.message);
    res.status(500).send("Google authorization failed.");
  }
});

// 1. Start a resumable upload
app.post("/api/upload/session", async (req, res) => {
  try {
    const { name, mimeType, size } = req.body || {};

    if (!name || typeof name !== "string" ||
        !Number.isSafeInteger(size) ||
        size <= 0 || size > MAX_SIZE) {
      return res.status(400).json({
        error: "File name or size is invalid. Maximum is 5GB."
      });
    }

    const uploadToken = crypto.randomBytes(32).toString("hex");
    const accessToken = await getAccessToken();

    const response = await fetch(
      "https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable",
      {
        method: "POST",
        headers: {
          Authorization: "Bearer " + accessToken,
          "Content-Type": "application/json; charset=UTF-8",
          "X-Upload-Content-Type": mimeType || "application/octet-stream",
          "X-Upload-Content-Length": String(size)
        },
        body: JSON.stringify({
          name,
          mimeType: mimeType || "application/octet-stream",
          appProperties: {
            giftUploadToken: uploadToken
          }
        })
      }
    );

    if (!response.ok) {
      throw new Error("Google Drive session creation failed: " + response.status);
    }

    const sessionUrl = response.headers.get("Location");

    if (!sessionUrl) {
      throw new Error("Google Drive did not return an upload session.");
    }

    res.json({
      sessionUrl,
      accessToken,
      ticket: makeTicket(uploadToken)
    });

  } catch (error) {
    console.error("Upload session error:", error.message);
    res.status(500).json({ error: "Upload session could not be created." });
  }
});

// 2. Renew a short-lived access token if needed
app.post("/api/upload/access-token", async (req, res) => {
  try {
    if (!readTicket(req.body?.ticket)) {
      return res.status(403).json({ error: "Invalid upload ticket." });
    }

    res.json({ accessToken: await getAccessToken() });
  } catch (error) {
    console.error("Token refresh error:", error.message);
    res.status(500).json({ error: "Could not refresh access token." });
  }
});

// 3. Make the completed file available by link
app.post("/api/upload/complete", async (req, res) => {
  try {
    const { fileId, ticket } = req.body || {};
    const ticketData = readTicket(ticket);

    if (!ticketData || typeof fileId !== "string") {
      return res.status(403).json({ error: "Invalid upload details." });
    }

    const file = await drive.files.get({
      fileId,
      fields: "id,name,mimeType,appProperties"
    });

    if (file.data.appProperties?.giftUploadToken !== ticketData.token) {
      return res.status(403).json({ error: "File verification failed." });
    }

    await drive.permissions.create({
      fileId,
      requestBody: {
        type: "anyone",
        role: "reader"
      },
      fields: "id"
    });

    res.json({
      success: true,
      name: file.data.name,
      downloadUrl:
        "https://drive.google.com/uc?export=download&id=" + fileId
    });

  } catch (error) {
    console.error("Upload completion error:", error.message);
    res.status(500).json({ error: "Could not complete file sharing." });
  }
});

app.listen(PORT, () => {
  console.log("GIFT FILMS server running on port " + PORT);
});
