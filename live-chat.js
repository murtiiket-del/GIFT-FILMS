
const CHAT_SERVER = "https://gift-films.onrender.com";

const chatName = document.getElementById("liveChatName");
const chatMessage = document.getElementById("liveChatMessage");
const chatForm = document.getElementById("liveChatForm");
const messagesBox = document.getElementById("liveMessages");
const chatStatus = document.getElementById("chatStatus");

if (chatForm && chatName && chatMessage && messagesBox) {
  const socket = io(CHAT_SERVER);

  function showMessage(item) {
    const row = document.createElement("div");
    row.style.padding = "9px";
    row.style.marginBottom = "8px";
    row.style.borderBottom = "1px solid #777";

    const author = document.createElement("strong");
    author.textContent = item.name + ": ";

    const message = document.createElement("span");
    message.textContent = item.message;

    const time = document.createElement("small");
    time.textContent = " " + new Date(item.time).toLocaleTimeString();

    row.append(author, message, time);
    messagesBox.appendChild(row);
    messagesBox.scrollTop = messagesBox.scrollHeight;
  }

  socket.on("connect", () => {
    chatStatus.textContent = "Chat online.";
  });

  socket.on("disconnect", () => {
    chatStatus.textContent = "Chat irraa citeera. Irra deebi'ee yaalaa jira...";
  });

  socket.on("chat:history", (items) => {
    messagesBox.replaceChildren();
    items.forEach(showMessage);
  });

  socket.on("chat:new", showMessage);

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

    socket.emit("chat:send", { name, message });
    chatMessage.value = "";
  });
}

