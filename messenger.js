async function findUser() {
  if (!currentUser) {
    return status("Please login first.");
  }

  const email = document
    .getElementById("gmSearch")
    .value.trim().toLowerCase();

  if (!email) return status("Enter an email address.");

  try {
    status("STEP 1: Searching user...");

    const users = await getDocs(
      query(
        collection(db, "users"),
        where("email", "==", email)
      )
    );

    status("STEP 2: Checking user...");

    const match = users.docs.find(
      item => item.id !== currentUser.uid
    );

    if (!match) {
      return status("User not found.");
    }

    const otherId = match.id;

    const chatId = [
      currentUser.uid,
      otherId
    ].sort().join("_");

    status("STEP 3: Checking private chat...");

    const chatRef = doc(db, "chats", chatId);
    const chatSnap = await getDoc(chatRef);

    status("STEP 4: Opening private chat...");

    if (!chatSnap.exists()) {
      await setDoc(chatRef, {
        members: [currentUser.uid, otherId],
        createdAt: serverTimestamp()
      });
    }

    activeChat = chatId;

    document.getElementById("gmChatTitle").textContent =
      "Private Chat with " + email;

    status("Private chat opened successfully.");

    listenMessages();

  } catch (error) {
    console.error("Messenger error:", error);
    status("ERROR AT: " + error.code + " | " + error.message);
  }
}
