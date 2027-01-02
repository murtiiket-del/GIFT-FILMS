
import {
  initializeApp,
  getApps,
  getApp
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js";

import {
  getAuth,
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";

import {
  getFirestore,
  collection,
  doc,
  getDocs,
  setDoc,
  addDoc,
  query,
  where,
  orderBy,
  onSnapshot,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";

// FIREBASE CONFIGURATION
const firebaseConfig = {
  apiKey: "YOUR_FIREBASE_API_KEY",
  authDomain: "gift-messenger-ab79c.firebaseapp.com",
  projectId: "gift-messenger-ab79c",
  storageBucket: "gift-messenger-ab79c.firebasestorage.app",
  messagingSenderId: "370028864155",
  appId: "1:370028864155:web:ff99c8074ae583e784dc3e",
  measurementId: "G-1VZ0L6E61G"
};

// INITIALIZE FIREBASE
const app = getApps().length
  ? getApp()
  : initializeApp(firebaseConfig);

const auth = getAuth(app);
const db = getFirestore(app);

let currentUser = null;
let activeChat = null;
let stopMessages = null;

// CREATE MESSENGER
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
      style="width:70%;padding:10px"
    >

    <button id="gmFind">Find User</button>

    <p id="gmStatus">Welcome to Gift Messenger.</p>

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
        type="text"
        placeholder="Write a message..."
        required
        style="flex:1;min-width:0;padding:10px"
      >

      <button type="submit">Send</button>
    </form>
  `;

  document.body.appendChild(root);

  document.getElementById("gmLogout").onclick = () => {
    signOut(auth).catch(showError);
  };

  document.getElementById("gmFind").onclick = findUser;

  document.getElementById("gmSendForm").onsubmit = sendMessage;
}

// STATUS
function status(message) {
  const el = document.getElementById("gmStatus");
  if (el) el.textContent = message;
}

// ERROR
function showError(error) {
  console.error("GIFT MESSENGER:", error);

  status(
    "Error Code: " +
    (error.code || "unknown") +
    " | " +
    error.message
  );
}

// FIND USER
async function findUser() {
  if (!currentUser) {
    return status("Please login first.");
  }

  const email = document
    .getElementById("gmSearch")
    .value.trim().toLowerCase();

  if (!email) {
    return status("Enter an email address.");
  }

  if (email === currentUser.email.toLowerCase()) {
    return status("You cannot chat with your own account.");
  }

  try {
    status("Searching user...");

    const usersSnapshot = await getDocs(
      query(
        collection(db, "users"),
        where("email", "==", email)
      )
    );

    const match = usersSnapshot.docs.find(
      item => item.id !== currentUser.uid
    );

    if (!match) {
      return status("User not found.");
    }

    const otherId = match.id;

    const members = [
      currentUser.uid,
      otherId
    ].sort();

    const chatId = members.join("_");

    status("Opening private chat...");

    await setDoc(
      doc(db, "chats", chatId),
      {
        members,
        createdAt: serverTimestamp()
      },
      { merge: true }
    );

    activeChat = chatId;

    document.getElementById("gmChatTitle").textContent =
      "Private Chat with " + email;

    status("Private chat opened successfully.");

    listenMessages();

  } catch (error) {
    showError(error);
  }
}

// LISTEN TO MESSAGES
function listenMessages() {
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
    showError
  );
}

// SEND MESSAGE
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

// AUTHENTICATION
onAuthStateChanged(auth, user => {
  currentUser = user;

  if (user) {
    showMessenger();

    const userLabel = document.getElementById("gmUser");

    if (userLabel) {
      userLabel.textContent = "Signed in as " + user.email;
    }

  } else {
    const root = document.getElementById("giftMessengerApp");

    if (root) root.remove();

    if (stopMessages) stopMessages();

    stopMessages = null;
    activeChat = null;
  }
});
