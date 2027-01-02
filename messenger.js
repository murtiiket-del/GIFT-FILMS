
import { createClient } from
  "https://esm.sh/@supabase/supabase-js@2";

// SUPABASE CONFIGURATION
const SUPABASE_URL =
  "https://hsngybrkvxllaagxxjzx.supabase.co";

const SUPABASE_KEY =
  "sb_publishable_7DukvmVN0qkees4WlvxaMg_RaBrT7Tg";

const supabase = createClient(
  SUPABASE_URL,
  SUPABASE_KEY
);

let currentUser = null;
let activeChat = null;
let stopMessages = null;

// STATUS
function status(message) {
  const el = document.getElementById("chatStatus");
  if (el) el.textContent = message;
}

// CREATE OR UPDATE PROFILE
async function saveProfile(user) {
  const { error } = await supabase
    .from("profiles")
    .upsert(
      { id: user.id },
      { onConflict: "id" }
    );

  if (error) throw error;
}

// LOAD CHATS
async function loadChats() {
  const { data, error } = await supabase.rpc("get_my_chats");

  if (error) throw error;

  const list = document.getElementById("chatList");
  if (!list) return;

  list.replaceChildren();

  if (!data || data.length === 0) {
    const p = document.createElement("p");
    p.textContent = "No chats yet. Search for a user by email.";
    list.appendChild(p);
    return;
  }

  data.forEach(chat => {
    const button = document.createElement("button");

    button.type = "button";
    button.className = "chat-item";
    button.textContent = chat.other_email || "Private Chat";

    button.addEventListener("click", () => openChat(chat));

    list.appendChild(button);
  });
}

// FIND USER AND OPEN PRIVATE CHAT
async function findUser(email) {
  if (!currentUser) {
    status("Please login first.");
    return;
  }

  if (!email) {
    status("Enter an email address.");
    return;
  }

  if (email.toLowerCase() === currentUser.email.toLowerCase()) {
    status("You cannot chat with yourself.");
    return;
  }

  try {
    status("Searching user...");

    const { data, error } = await supabase.rpc(
      "create_private_chat",
      { target_email: email }
    );

    if (error) throw error;

    await loadChats();

    const { data: chats, error: listError } =
      await supabase.rpc("get_my_chats");

    if (listError) throw listError;

    const chat = chats.find(item => item.chat_id === data);

    if (!chat) {
      status("Chat created, but could not load its details.");
      return;
    }

    await openChat(chat);

  } catch (error) {
    status("Error: " + error.message);
  }
}

// OPEN CHAT
async function openChat(chat) {
  activeChat = chat.chat_id;

  const title = document.getElementById("chatTitle");
  if (title) {
    title.textContent = chat.other_email || "Private Chat";
  }

  const input = document.getElementById("messageInput");
  const send = document.getElementById("sendButton");

  if (input) input.disabled = false;
  if (send) send.disabled = false;

  await loadMessages();

  if (stopMessages) {
    await supabase.removeChannel(stopMessages);
  }

  stopMessages = supabase
    .channel("messages-" + activeChat)
    .on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "messages",
        filter: "chat_id=eq." + activeChat
      },
      () => loadMessages()
    )
    .subscribe();

  status("Connected to private chat.");
}

// LOAD MESSAGES
async function loadMessages() {
  if (!activeChat || !currentUser) return;

  const chatId = activeChat;

  const { data, error } = await supabase
    .from("messages")
    .select("id, sender_id, body, created_at")
    .eq("chat_id", chatId)
    .order("created_at", { ascending: true });

  if (error) {
    status("Message error: " + error.message);
    return;
  }

  if (chatId !== activeChat) return;

  const box = document.getElementById("chatBox");
  if (!box) return;

  box.replaceChildren();

  if (!data || data.length === 0) {
    const p = document.createElement("p");
    p.textContent = "No messages yet. Say hello!";
    box.appendChild(p);
    return;
  }

  data.forEach(item => {
    const line = document.createElement("div");

    line.className =
      "bubble" +
      (item.sender_id === currentUser.id ? " mine" : "");

    const text = document.createElement("div");
    text.textContent = item.body;

    const time = document.createElement("small");
    time.textContent =
      new Date(item.created_at).toLocaleString();

    line.append(text, time);
    box.appendChild(line);
  });

  box.scrollTop = box.scrollHeight;
}

// SEND MESSAGE
async function sendMessage(event) {
  event.preventDefault();

  if (!currentUser) {
    status("Please login first.");
    return;
  }

  if (!activeChat) {
    status("Find a user first.");
    return;
  }

  const input = document.getElementById("messageInput");
  const messageText = input.value.trim();

  if (!messageText) return;

  if (messageText.length > 5000) {
    status("Message is too long.");
    return;
  }

  const button = document.getElementById("sendButton");
  button.disabled = true;

  try {
    const { error } = await supabase
      .from("messages")
      .insert({
        chat_id: activeChat,
        sender_id: currentUser.id,
        body: messageText
      });

    if (error) throw error;

    input.value = "";
    await loadMessages();
    status("Message sent successfully.");

  } catch (error) {
    status("Send error: " + error.message);
  } finally {
    button.disabled = false;
  }
}

// LOGIN AND SIGNUP
async function startMessenger(user) {
  currentUser = user;

  try {
    await saveProfile(user);

    const authArea = document.getElementById("authArea");
    const appArea = document.getElementById("appArea");

    if (authArea) authArea.style.display = "none";
    if (appArea) appArea.style.display = "block";

    const loggedUser = document.getElementById("loggedUser");
    if (loggedUser) {
      loggedUser.textContent = "Signed in as " + user.email;
    }

    await loadChats();

  } catch (error) {
    status("Setup error: " + error.message);
  }
}

// LOGOUT
async function logout() {
  const { error } = await supabase.auth.signOut();

  if (error) status(error.message);
}

// EVENT LISTENERS
document.addEventListener("DOMContentLoaded", async () => {

  const newChatForm = document.getElementById("newChatForm");

  if (newChatForm) {
    newChatForm.addEventListener("submit", event => {
      event.preventDefault();

      const email = document
        .getElementById("targetEmail")
        .value.trim().toLowerCase();

      findUser(email);
    });
  }

  const sendForm = document.getElementById("sendForm");

  if (sendForm) {
    sendForm.addEventListener("submit", sendMessage);
  }

  const logoutButton = document.getElementById("logoutButton");

  if (logoutButton) {
    logoutButton.addEventListener("click", logout);
  }

  const { data, error } = await supabase.auth.getSession();

  if (error) {
    status(error.message);
    return;
  }

  if (data.session?.user) {
    await startMessenger(data.session.user);
  }

  supabase.auth.onAuthStateChange((event, session) => {
    setTimeout(async () => {
      if (session?.user) {
        await startMessenger(session.user);
      } else {
        currentUser = null;
        activeChat = null;

        if (stopMessages) {
          await supabase.removeChannel(stopMessages);
          stopMessages = null;
        }

        const authArea = document.getElementById("authArea");
        const appArea = document.getElementById("appArea");

        if (authArea) authArea.style.display = "block";
        if (appArea) appArea.style.display = "none";
      }
    }, 0);
  });

});
