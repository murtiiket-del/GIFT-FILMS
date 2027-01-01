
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

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

let currentUser = null;
let activeChat = null;
let stopMessages = null;

function showMessenger() {
  if (document.getElementById("giftMessengerApp")) return;

  const root = document.createElement("section");
  root.id = "giftMessengerApp";
  root.style.cssText = "max-width:650px;margin:25px auto;padding:20px;background:#171717;color:white;border-radius:14px;font-family:Arial";

  root.innerHTML = `
    <h2>GIFT MESSENGER</h2>
    <p id="gmUser"></p>
    <button id="gmLogout">Logout</button>
    <hr>
    <h3>Find a user by email</h3>
    <input id="gmSearch" type="email" placeholder="Enter user's email">
    <button id="gmFind">Find User</button>
    <p id="gmStatus"></p>
    <div id="gmChats"></div>
    <hr>
    <h3 id="gmChatTitle">Private Chat</h3>
    <div id="gmMessages" style="height:250px;overflow-y:auto;background:#090909;padding:12px;border-radius:8px"></div>
    <form id="gmSendForm" style="display:flex;gap:8px;margin-top:12px">
      <input id="gmMessage" placeholder="Write a message..." required style="flex:1;min-width:0">
      <button type="submit">Send</button>
    </form>
  `;

  document.body.appendChild(root);

  document.getElementById("gmLogout").onclick = () => signOut(auth);

  document.getElementById("gmFind").onclick = findUser;
  document.getElementById("gmSendForm").onsubmit = sendMessage;
}

function status(message) {
  const el = document.getElementById("gmStatus");
  if (el) el.textContent = message;
}

async function findUser() {
  const email = document.getElementById("gmSearch").value.trim().toLowerCase();
  if (!email) return status("Enter an email address.");

  status("Searching...");

  try {
    const users = await getDocs(
      query(collection(db, "users"), where("email", "==", email))
    );

    const match = users.docs.find(item => item.id !== currentUser.uid);

    if (!match) return status("User not found.");

    const otherId = match.id;
    const chatId = [currentUser.uid, otherId].sort().join("_");
    const chatRef = doc(db, "chats", chatId);
    const chatSnap = await getDoc(chatRef);

    if (!chatSnap.exists()) {
      await setDoc(chatRef, {
        members: [currentUser.uid, otherId],
        createdAt: serverTimestamp()
      });
    }

    activeChat = chatId;
    document.getElementById("gmChatTitle").textContent =
      "Chat with " + email;

    status("Private chat opened.");
    listenMessages();
  } catch (error) {
    status("Error: " + error.message);
  }
}

function listenMessages() {
  if (stopMessages) stopMessages();

  const messages = collection(db, "chats", activeChat, "messages");
  const messageQuery = query(messages, orderBy("createdAt"));

  stopMessages = onSnapshot(messageQuery, snapshot => {
    const box = document.getElementById("gmMessages");
    box.innerHTML = "";

    snapshot.forEach(item => {
      const data = item.data();
      const line = document.createElement("p");
      line.textContent =
        (data.senderId === currentUser.uid ? "You: " : "Other: ") +
        data.text;
      box.appendChild(line);
    });

    box.scrollTop = box.scrollHeight;
  }, error => status("Message error: " + error.message));
}

async function sendMessage(event) {
  event.preventDefault();

  if (!activeChat) return status("Find a user first.");

  const input = document.getElementById("gmMessage");
  const text = input.value.trim();

  if (!text) return;

  try {
    await addDoc(
      collection(db, "chats", activeChat, "messages"),
      {
        senderId: currentUser.uid,
        text,
        createdAt: serverTimestamp()
      }
    );

    input.value = "";
    status("Message sent.");
  } catch (error) {
    status("Send error: " + error.message);
  }
}

onAuthStateChanged(auth, user => {
  currentUser = user;

  if (user) {
    showMessenger();
    document.getElementById("gmUser").textContent =
      "Signed in as " + user.email;
  } else {
    const root = document.getElementById("giftMessengerApp");
    if (root) root.remove();
    if (stopMessages) stopMessages();
    stopMessages = null;
    activeChat = null;
  }
});
