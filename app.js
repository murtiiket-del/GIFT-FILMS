```javascript
// CURRENT YEAR
document.getElementById("year").textContent =
  new Date().getFullYear();


// BOOKING FORM
document.getElementById("bookingForm")
.addEventListener("submit", function(e) {

  e.preventDefault();

  const name =
    document.getElementById("customerName").value.trim();

  const phone =
    document.getElementById("customerPhone").value.trim();

  const service =
    document.getElementById("service").value;

  const details =
    document.getElementById("details").value.trim();

  const message =
`GIFT FILMS BOOKING REQUEST

Name: ${name}
Phone: ${phone}
Service: ${service}
Details: ${details}`;

  window.open(
    "https://wa.me/251910198723?text=" +
    encodeURIComponent(message),
    "_blank"
  );
});


// INVITE WEBSITE
const shareButton =
  document.getElementById("shareButton");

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
        await navigator.clipboard.writeText(
          window.location.href
        );

        alert("Website link copied!");
      }

    } catch (error) {
      console.log("Sharing cancelled");
    }

  });

}


// FILE SELECTION
const fileUpload =
  document.getElementById("fileUpload");

const fileInfo =
  document.getElementById("fileInfo");

if (fileUpload) {

  fileUpload.addEventListener("change", function() {

    const file = this.files[0];

    if (!file) {
      fileInfo.textContent = "Faayila filadhu.";
      return;
    }

    const maxSize = 5 * 1024 * 1024 * 1024;

    if (file.size > maxSize) {

      alert("File 5GB ol ta'uu hin danda'u.");

      this.value = "";
      fileInfo.textContent = "Faayila biraa filadhu.";

      return;
    }

    const sizeGB =
      (file.size / (1024 * 1024 * 1024)).toFixed(2);

    fileInfo.textContent =
      file.name + " - " + sizeGB + " GB";

  });

}


// CHAT FORM
const chatForm =
  document.getElementById("chatForm");

if (chatForm) {

  chatForm.addEventListener("submit", function(e) {

    e.preventDefault();

    const name =
      document.getElementById("chatName").value.trim();

    const message =
      document.getElementById("chatMessage").value.trim();

    if (!name || !message) {
      alert("Maqaa fi ergaa guuti.");
      return;
    }

    const text =
`GIFT FILMS WEBSITE CHAT

Name: ${name}

Message: ${message}`;

    window.open(
      "https://wa.me/251910198723?text=" +
      encodeURIComponent(text),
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
```
