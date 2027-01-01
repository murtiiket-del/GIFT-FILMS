
const express = require("express");
const cors = require("cors");
const { google } = require("googleapis");
const crypto = require("crypto");
const http = require("http");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);

const PORT = process.env.PORT || 3000;

const MAX_SIZE = 5 * 1024 * 1024 * 1024;
const CHUNK_SIZE = 8 * 1024 * 1024;

const WEBSITE_ORIGIN = "https://murtiiket-del.github.io";

// CORS
app.use(cors({
  origin: WEBSITE_ORIGIN,
  methods: ["GET", "POST", "OPTIONS"],
  allowedHeaders: [
    "Content-Type",
    "X-Upload-Ticket",
    "X-Upload-Offset"
  ]
}));

// LIVE CHAT SERVER
const io = new Server(server, {
  cors: {
    origin: WEBSITE_ORIGIN,
    methods: ["GET", "POST"]
  },
  maxHttpBufferSize: 1e6
});

// Chat messages are kept in memory.
// They reset when the server restarts.
const chatMessages = [];

io.on("connection", (socket) => {
  console.log("Chat user connected:", socket.id);

  // Send recent messages to new visitors
  socket.emit("chat:history", chatMessages);

  socket.on("chat:send", (data) => {
    if (!data ||
        typeof data.name !== "string" ||
        typeof data.message !== "string") {
      return;
    }

    const name = data.name.trim().slice(0, 40);
    const message = data.message.trim().slice(0, 1000);

    if (!name || !message) return;

    // Basic message rate limit
    const now = Date.now();

    if (socket.lastChatTime &&
        now - socket.lastChatTime < 1500) {
      return;
    }

    socket.lastChatTime = now;

    const item = {
      name,
      message,
      time: new Date().toISOString()
    };

    chatMessages.push(item);

    // Keep only the latest 100 messages
    if (chatMessages.length > 100) {
      chatMessages.shift();
    }

    // Send to all connected visitors
    io.emit("chat:new", item);
  });

  socket.on("disconnect", () => {
    console.log("Chat user disconnected:", socket.id);
  });
});

// JSON requests
app.use(express.json({ limit: "100kb" }));

// GOOGLE AUTHENTICATION
const oauth2Client = new google.auth.OAuth2(
  process.env.GOOGLE_CLIENT_ID,
  process.env.GOOGLE_CLIENT_SECRET
);

oauth2Client.setCredentials({
  refresh_token: process.env.GOOGLE_REFRESH_TOKEN
});

const drive = google.drive({
  version: "v3",
  auth: oauth2Client
});

// SIGN UPLOAD TICKET
function sign(value) {
  return crypto
    .createHmac("sha256", process.env.GOOGLE_CLIENT_SECRET)
    .update(value)
    .digest("base64url");
}

function makeTicket(data) {
  const payload = Buffer.from(JSON.stringify({
    ...data,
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
      !crypto.timingSafeEqual(a, b)) {
    return null;
  }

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

// GOOGLE ACCESS TOKEN
async function getAccessToken() {
  if (!process.env.GOOGLE_REFRESH_TOKEN) {
    throw new Error("Google refresh token missing");
  }

  const result = await oauth2Client.getAccessToken();

  if (!result.token) {
    throw new Error("Google access token unavailable");
  }

  return result.token;
}

// HOME
app.get("/", (req, res) => {
  res.send("GIFT FILMS Backend is running!");
});

// HEALTH CHECK
app.get("/health", (req, res) => {
  res.json({
    status: "online",
    service: "GIFT FILMS",
    chat: "enabled"
  });
});

// CREATE UPLOAD SESSION
app.post("/api/upload/session", async (req, res) => {
  try {
    const { name, mimeType, size } = req.body || {};

    if (
      typeof name !== "string" ||
      !name.trim() ||
      !Number.isSafeInteger(size) ||
      size <= 0 ||
      size > MAX_SIZE
    ) {
      return res.status(400).json({
        error: "Invalid file. Maximum size is 5GB."
      });
    }

    if (!process.env.GOOGLE_CLIENT_SECRET) {
      throw new Error("Google client secret missing");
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
          "X-Upload-Content-Type":
            mimeType || "application/octet-stream",
          "X-Upload-Content-Length": String(size)
        },
        body: JSON.stringify({
          name: name.trim(),
          mimeType: mimeType || "application/octet-stream",
          appProperties: {
            giftUploadToken: uploadToken
          }
        })
      }
    );

    if (!response.ok) {
      throw new Error(
        "Google Drive session error: " + response.status
      );
    }

    const sessionUrl = response.headers.get("Location");

    if (!sessionUrl) {
      throw new Error("Upload session URL missing");
    }

    const ticket = makeTicket({
      token: uploadToken,
      sessionUrl,
      size
    });

    res.json({ ticket });

  } catch (error) {
    console.error("Upload session error:", error.message);

    res.status(500).json({
      error: "Could not create upload session."
    });
  }
});

// RECEIVE CHUNK AND FORWARD TO GOOGLE DRIVE
app.post(
  "/api/upload/chunk",
  express.raw({
    type: "application/octet-stream",
    limit: "9mb"
  }),
  async (req, res) => {
    try {
      const ticket = readTicket(
        req.headers["x-upload-ticket"]
      );

      const offset = Number(
        req.headers["x-upload-offset"]
      );

      const chunk = req.body;

      if (
        !ticket ||
        !ticket.sessionUrl ||
        !Buffer.isBuffer(chunk) ||
        !Number.isSafeInteger(offset) ||
        offset < 0 ||
        chunk.length === 0 ||
        chunk.length > CHUNK_SIZE ||
        offset + chunk.length > ticket.size
      ) {
        return res.status(400).json({
          error: "Invalid upload chunk."
        });
      }

      if (!ticket.sessionUrl.startsWith(
        "https://www.googleapis.com/upload/drive/v3/files?"
      )) {
        return res.status(400).json({
          error: "Invalid upload session."
        });
      }

      const accessToken = await getAccessToken();
      const end = offset + chunk.length - 1;

      const response = await fetch(ticket.sessionUrl, {
        method: "PUT",
        headers: {
          Authorization: "Bearer " + accessToken,
          "Content-Type": "application/octet-stream",
          "Content-Range":
            `bytes ${offset}-${end}/${ticket.size}`
        },
        body: chunk
      });

      if (response.status === 308) {
        return res.json({
          uploaded: true,
          complete: false
        });
      }

      if (
        response.status === 200 ||
        response.status === 201
      ) {
        const result = await response.json();

        return res.json({
          uploaded: true,
          complete: true,
          fileId: result.id
        });
      }

      const errorText = await response.text();

      console.error(
        "Google chunk error:",
        response.status,
        errorText
      );

      return res.status(502).json({
        error: "Google Drive rejected the upload chunk.",
        status: response.status
      });

    } catch (error) {
      console.error("Chunk upload error:", error.message);

      res.status(500).json({
        error: "Chunk upload failed."
      });
    }
  }
);

// COMPLETE AND SHARE FILE
app.post("/api/upload/complete", async (req, res) => {
  try {
    const { fileId, ticket: rawTicket } = req.body || {};
    const ticket = readTicket(rawTicket);

    if (
      !ticket ||
      typeof fileId !== "string" ||
      !fileId
    ) {
      return res.status(403).json({
        error: "Invalid upload details."
      });
    }

    const file = await drive.files.get({
      fileId,
      fields: "id,name,mimeType,size,appProperties"
    });

    if (
      file.data.appProperties?.giftUploadToken !== ticket.token ||
      Number(file.data.size) !== ticket.size
    ) {
      return res.status(403).json({
        error: "File verification failed."
      });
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
        "https://drive.google.com/uc?export=download&id=" +
        encodeURIComponent(fileId)
    });

  } catch (error) {
    console.error("Complete upload error:", error.message);

    res.status(500).json({
      error: "Could not complete file sharing."
    });
  }
});

// START SERVER
server.listen(PORT, () => {
  console.log("GIFT FILMS server running on port " + PORT);
  console.log("GIFT FILMS Live Chat enabled");
});
