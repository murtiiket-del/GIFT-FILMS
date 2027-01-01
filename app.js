
// GIFT FILMS - MAIN APP

const API = "https://gift-films.onrender.com";

// CURRENT YEAR
const year = document.getElementById("year");
if (year) year.textContent = new Date().getFullYear();


// BOOKING FORM
const bookingForm = document.getElementById("bookingForm");

if (bookingForm) {
  bookingForm.addEventListener("submit", function(e) {
    e.preventDefault();

    const name = document.getElementById("customerName").value.trim();
    const phone = document.getElementById("customerPhone").value.trim();
    const service = document.getElementById("service").value;
    const details = document.getElementById("details").value.trim();

    const message = `GIFT FILMS BOOKING REQUEST

Name: ${name}
Phone: ${phone}
Service: ${service}
Details: ${details}`;

    window.open(
      "https://wa.me/251910198723?text=" + encodeURIComponent(message),
      "_blank"
    );
  });
}


// WEBSITE SHARE
const shareButton = document.getElementById("shareButton");

if (shareButton) {
  shareButton.addEventListener("click", async function() {
    const shareData = {
      title: "GIFT FILMS",
      text: "Visit GIFT FILMS - Video Production & Photography",
      url: window.location.href
    };

    try {
      if (navigator.share) {
        await navigator.share(shareData);
      } else {
        await navigator.clipboard.writeText(window.location.href);
        alert("Website link copied!");
      }
    } catch (error) {
      console.log("Sharing cancelled");
    }
  });
}


// FILE UPLOAD
const fileUpload = document.getElementById("fileUpload");
const fileInfo = document.getElementById("fileInfo");
const uploadButton = document.getElementById("uploadButton");

if (fileUpload && uploadButton && fileInfo) {

  const MAX_SIZE = 5 * 1024 * 1024 * 1024;
  const CHUNK_SIZE = 8 * 1024 * 1024;

  fileUpload.addEventListener("change", function() {
    const file = this.files[0];

    if (!file) {
      fileInfo.textContent = "Faayila filadhu.";
      return;
    }

    if (file.size > MAX_SIZE) {
      alert("Faayilli 5GB ol ta'uu hin danda'u.");
      this.value = "";
      fileInfo.textContent = "Faayila biraa filadhu.";
      return;
    }

    fileInfo.textContent =
      file.name + " - " +
      (file.size / (1024 * 1024 * 1024)).toFixed(2) + " GB";
  });


  uploadButton.addEventListener("click", async function() {

    const file = fileUpload.files[0];

    if (!file) {
      alert("Dura faayila filadhu.");
      return;
    }

    if (file.size > MAX_SIZE) {
      alert("Faayilli 5GB ol ta'uu hin danda'u.");
      return;
    }

    uploadButton.disabled = true;

    try {

      fileInfo.textContent = "Upload qopheessaa jira...";

      // Create Google Drive upload session
      const sessionResponse = await fetch(
        API + "/api/upload/session",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: file.name,
            mimeType: file.type || "application/octet-stream",
            size: file.size
          })
        }
      );

      if (!sessionResponse.ok) {
        throw new Error("Upload session uumuu hin dandeenye.");
      }

      const session = await sessionResponse.json();

      if (!session.sessionUrl || !session.ticket) {
        throw new Error("Upload session sirrii miti.");
      }

      // Upload file in chunks
      let offset = 0;
      let fileId = null;

      while (offset < file.size) {

        const end = Math.min(offset + CHUNK_SIZE, file.size);
        const chunk = file.slice(offset, end);

        fileInfo.textContent =
          "Upload: " +
          Math.round((end / file.size) * 100) + "%";

        const response = await fetch(session.sessionUrl, {
          method: "PUT",
          headers: {
            "Content-Type": file.type || "application/octet-stream",
            "Content-Range":
              `bytes ${offset}-${end - 1}/${file.size}`
          },
          body: chunk
        });

        if (response.status === 308) {
          offset = end;
          continue;
        }

        if (response.status === 200 || response.status === 201) {
          const result = await response.json();
          fileId = result.id;
          offset = end;
          break;
        }

        throw new Error(
          "Google Drive upload error: " + response.status
        );
      }

      if (!fileId) {
        throw new Error("File ID argamuu hin dandeenye.");
      }

      // Complete and create sharing link
      fileInfo.textContent = "Link qopheessaa jira...";

      const completeResponse = await fetch(
        API + "/api/upload/complete",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            fileId: fileId,
            ticket: session.ticket
          })
        }
      );

      if (!completeResponse.ok) {
        throw new Error("Link qopheessuu hin dandeenye.");
      }

      const completed = await completeResponse.json();

      if (!completed.success || !completed.downloadUrl) {
        throw new Error("Link download argamuu hin dandeenye.");
      }

      fileInfo.textContent =
        "Upload xumurame! Link: " + completed.downloadUrl;

      await navigator.clipboard.writeText(completed.downloadUrl);

      alert("Upload xumurame! Link download copy ta'eera.");

      window.open(
        "https://t.me/share/url?url=" +
        encodeURIComponent(completed.downloadUrl) +
        "&text=" + encodeURIComponent("GIFT FILMS - Download file"),
        "_blank"
      );

    } catch (error) {

      console.error(error);

      fileInfo.textContent =
        "Upload hin milkoofne: " + error.message;

      alert(
        "Upload irratti rakkoon uumame. " +
        "Internet fi Render logs ilaali."
      );

    } finally {
      uploadButton.disabled = false;
    }

  });
}


// CHAT FORM
const chatForm = document.getElementById("chatForm");

if (chatForm) {
  chatForm.addEventListener("submit", function(e) {
    e.preventDefault();

    const name = document.getElementById("chatName").value.trim();
    const message = document.getElementById("chatMessage").value.trim();

    if (!name || !message) {
      alert("Maqaa fi ergaa guuti.");
      return;
    }

    const text = `GIFT FILMS WEBSITE CHAT

Name: ${name}

Message: ${message}`;

    window.open(
      "https://wa.me/251910198723?text=" + encodeURIComponent(text),
      "_blank"
    );
  });
}


// SERVICE WORKER
if ("serviceWorker" in navigator) {
  window.addEventListener("load", function() {
    navigator.serviceWorker
      .register("./service-worker.js")
      .catch(function(error) {
        console.log("Service Worker:", error);
      });
  });
}
