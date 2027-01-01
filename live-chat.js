
const CHAT_SERVER = "https://gift-films.onrender.com";

const chatName = document.getElementById("liveChatName");
const chatMessage = document.getElementById("liveChatMessage");
const chatForm = document.getElementById("liveChatForm");
const messagesBox = document.getElementById("liveMessages");
const chatStatus = document.getElementById("chatStatus");

function setStatus(message) {
  if (chatStatus) {
    chatStatus.textContent = message;
  }
}

if (chatForm && chatName && chatMessage && messagesBox) {

  if (typeof io === "undefined") {
    setStatus("Socket.IO hin feene. Fuula haaromsi.");
  } else {

    const socket = io(CHAT_SERVER, {
      transports: ["websocket", "polling"],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 2000,
      timeout: 20000
    });

    function showMessage(item) {
      if (!item) return;

      const row = document.createElement("div");
      row.style.padding = "9px";
      row.style.marginBottom = "8px";
      row.style.borderBottom = "1px solid #777";

      const author = document.createElement("strong");
      author.textContent = (item.name || "Guest") + ": ";

      const message = document.createElement("span");
      message.textContent = item.message || "";

      const time = document.createElement("small");
      time.textContent = item.time
        ? " " + new Date(item.time).toLocaleTimeString()
        : "";

      row.append(author, message, time);
      messagesBox.appendChild(row);
      messagesBox.scrollTop = messagesBox.scrollHeight;
    }

    socket.on("connect", () => {
      setStatus("Chat online.");
    });

    socket.on("disconnect", () => {
      setStatus("Chat irraa citeera. Irra deebi'ee yaalaa jira...");
    });

    socket.on("connect_error", (error) => {
      setStatus("Connection error: " + error.message);
      console.error("Chat connection error:", error);
    });

    socket.on("chat:history", (items) => {
      messagesBox.replaceChildren();

      if (Array.isArray(items)) {
        items.forEach(showMessage);
      }
    });

    socket.on("chat:new", (item) => {
      showMessage(item);
    });

    chatForm.addEventListener("submit", (event) => {
      event.preventDefault();

      const name = chatName.value.trim();
      const message = chatMessage.value.trim();

      if (!name || !message) {
        alert("Maqaa fi ergaa kee guuti.");
        return;
      }

      if (!socket.connected) {
        alert("Chat amma offline dha. Xiqqoo eegi.");
        return;
      }

      socket.emit("chat:send", {
        name: name,
        message: message
      });

      chatMessage.value = "";
    });
  }
}
