
// GIFT FILMS - LIVE CHAT

(() => {
  "use strict";

  // Prevent duplicate initialization
  if (window.__giftFilmsChatStarted) return;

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

  // Check required HTML elements
  if (!chatForm || !chatName || !chatMessage || !messagesBox) {
    console.error("GIFT FILMS: Chat HTML elements not found.");
    return;
  }

  // Check Socket.IO client
  if (typeof window.io === "undefined") {
    setStatus("Socket.IO hin feene. Fuula haaromsi.");
    console.error("Socket.IO client not loaded.");
    return;
  }

  window.__giftFilmsChatStarted = true;

  // Connect to chat server
  const socket = window.io(CHAT_SERVER, {
    transports: ["websocket", "polling"],
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 2000,
    timeout: 20000
  });

  // Display one message
  function showMessage(item) {
    if (!item) return;

    const messageItem = document.createElement("div");
    messageItem.className = "chat-message";

    const nameElement = document.createElement("strong");
    nameElement.textContent = item.name || "Guest";

    const textElement = document.createElement("p");
    textElement.textContent = item.message || "";

    const timeElement = document.createElement("small");
    timeElement.textContent = item.time || "";

    messageItem.appendChild(nameElement);
    messageItem.appendChild(textElement);
    messageItem.appendChild(timeElement);

    messagesBox.appendChild(messageItem);
    messagesBox.scrollTop = messagesBox.scrollHeight;
  }

  // Connection events
  socket.on("connect", () => {
    setStatus("Chat online dha.");
    console.log("GIFT FILMS chat connected.");
  });

  socket.on("disconnect", () => {
    setStatus("Connection cite. Deebitee yaali.");
  });

  socket.on("connect_error", (error) => {
    setStatus("Chat connection error.");
    console.error("Chat connection error:", error.message);
  });

  // Load previous messages
  socket.on("chat:history", (messages) => {
    messagesBox.replaceChildren();

    if (Array.isArray(messages)) {
      messages.forEach(showMessage);
    }
  });

  // Receive new messages
  socket.on("chat:new", (item) => {
    showMessage(item);
  });

  // Send message
  chatForm.addEventListener("submit", (event) => {
    event.preventDefault();

    const name = chatName.value.trim();
    const message = chatMessage.value.trim();

    if (!name || !message) {
      setStatus("Maqaa fi ergaa guuti.");
      return;
    }

    if (!socket.connected) {
      setStatus("Server waliin wal hin qunnamne.");
      return;
    }

    socket.emit("chat:send", {
      name: name,
      message: message
    });

    chatMessage.value = "";
    chatMessage.focus();
  });

})();
