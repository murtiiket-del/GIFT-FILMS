
import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js";

import {
  getAuth,
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";

import {
  getFirestore,
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  addDoc,
  query,
  where,
  orderBy,
  onSnapshot,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyBb2M6umORPs8Thmce8EXTJJxLmQZF1M3Q",
  authDomain: "gift-messenger-ab79c.firebaseapp.com",
  projectId: "gift-messenger-ab79c",
  storageBucket: "gift-messenger-ab79c.firebasestorage.app",
  messagingSenderId: "370028864155",
  appId: "1:370028864155:web:ff99c8074ae583e784dc3e",
  measurementId: "G-1VZ0L6E61G"
};

const app = getApps().length
  ? getApp()
  : initializeApp(firebaseConfig);

const auth = getAuth(app);
const db = getFirestore(app);

let currentUser = null;
let activeChat = null;
let stopMessages = null;

function showMessenger() {
  if (document.getElementById("giftMessengerApp")) return;

  const root = document.createElement("section");
  root.id = "giftMessengerApp";

  root.style.cssText = `
    max-width:650px;
    margin:25px auto;
    padding:20px;
    background:#171717;
    color:white;
    border-radius:14px;
    font-family:Arial,sans-serif;
  `;

  root.innerHTML = `
    <h2>GIFT MESSENGER</h2>

    <p id="gmUser"></p>

    <button id="gmLogout">Logout</button>

    <hr>

    <h3>Find a user by email</h3>

    <input
      id="gmSearch"
      type="email"
      placeholder="Enter user's email"
      style="width:100%;padding:12px;margin:8px 0"
    >

    <button id="gmFind">Find User</button>

    <p id="gmStatus">Welcome to Gift Messenger.</p>

    <div id="gmChats"></div>

    <hr>

    <h3 id="gmChatTitle">Private Chat</h3>

    <div
      id="gmMessages"
      style="
        height:250px;
        overflow-y:auto;
        background:#090909;
        padding:12px;
        border-radius:8px;
      "
    ></div>

    <form
      id="gmSendForm"
      style="display:flex;gap:8px;margin-top:12px"
    >
      <input
        id="gmMessage"
        placeholder="Write a message..."
        required
        style="flex:1;min-width:0;padding:12px"
      >

      <button type="submit">Send</button>
    </form>
  `;

  document.body.appendChild(root);

  document.getElementById("gmLogout").onclick = () => {
    signOut(auth).catch(error => showError(error));
  };

  document.getElementById("gmFind").onclick = findUser;

  document.getElementById("gmSendForm").onsubmit = sendMessage;
}

function status(message) {
  const el = document.getElementById("gmStatus");

  if (el) {
    el.textContent = message;
  }
}

function showError(error) {
  console.error("GIFT MESSENGER ERROR:", error);

  status(
    "Error Code: " +
    (error.code || "unknown") +
    " | " +
    error.message
  );
}

async function findUser() {
  if (!currentUser) {
    return status("Please login first.");
  }

  const emailInput = document.getElementById("gmSearch");

  const email = emailInput.value.trim().toLowerCase();

  if (!email) {
    return status("Enter an email address.");
  }

  status("Searching for user...");

  try {
    const usersRef = collection(db, "users");

    const userQuery = query(
      usersRef,
      where("email", "==", email)
    );

    const usersSnapshot = await getDocs(userQuery);

    const match = usersSnapshot.docs.find(
      item => item.id !== currentUser.uid
    );

    if (!match) {
      return status(
        "User not found. Check the email and account registration."
      );
    }

    const otherId = match.id;

    const chatId = [
      currentUser.uid,
      otherId
    ].sort().join("_");

    const chatRef = doc(db, "chats", chatId);

    const chatSnapshot = await getDoc(chatRef);

    if (!chatSnapshot.exists()) {
      await setDoc(chatRef, {
        members: [
          currentUser.uid,
          otherId
        ],
        createdAt: serverTimestamp()
      });
    }

    activeChat = chatId;

    document.getElementById("gmChatTitle").textContent =
      "Private Chat with " + email;

    status("Private chat opened successfully.");

    listenMessages();

  } catch (error) {
    showError(error);
  }
}

function listenMessages() {
  if (!activeChat) return;

  if (stopMessages) {
    stopMessages();
  }

  const messagesRef = collection(
    db,
    "chats",
    activeChat,
    "messages"
  );

  const messageQuery = query(
    messagesRef,
    orderBy("createdAt")
  );

  stopMessages = onSnapshot(
    messageQuery,
    snapshot => {
      const box = document.getElementById("gmMessages");

      if (!box) return;

      box.innerHTML = "";

      snapshot.forEach(item => {
        const data = item.data();

        const line = document.createElement("p");

        line.textContent =
          (data.senderId === currentUser.uid
            ? "You: "
            : "Other: ") +
          data.text;

        box.appendChild(line);
      });

      box.scrollTop = box.scrollHeight;

    },
    error => {
      showError(error);
    }
  );
}

async function sendMessage(event) {
  event.preventDefault();

  if (!currentUser) {
    return status("Please login first.");
  }

  if (!activeChat) {
    return status("Find a user first.");
  }

  const input = document.getElementById("gmMessage");

  const messageText = input.value.trim();

  if (!messageText) return;

  if (messageText.length > 5000) {
    return status("Message is too long.");
  }

  try {
    await addDoc(
      collection(
        db,
        "chats",
        activeChat,
        "messages"
      ),
      {
        senderId: currentUser.uid,
        text: messageText,
        createdAt: serverTimestamp()
      }
    );

    input.value = "";

    status("Message sent successfully.");

  } catch (error) {
    showError(error);
  }
}

onAuthStateChanged(auth, user => {
  currentUser = user;

  if (user) {
    showMessenger();

    const userLabel = document.getElementById("gmUser");

    if (userLabel) {
      userLabel.textContent =
        "Signed in as " + user.email;
    }

  } else {
    const root = document.getElementById("giftMessengerApp");

    if (root) {
      root.remove();
    }

    if (stopMessages) {
      stopMessages();
    }

    stopMessages = null;
    activeChat = null;
  }
});
