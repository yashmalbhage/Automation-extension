document.getElementById("start").addEventListener("click", async() => {
    let [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    // ensure we’re on the correct site
    if (!tab.url.startsWith("https://o2.openmrs.org/")) {
        document.getElementById("status").textContent =
            "⚠️ Please open https://o2.openmrs.org/* and try again";
        return;
    }

    // try to inject content.js if needed
    await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ["content.js"]
    });

    // send message to content.js
    chrome.tabs.sendMessage(tab.id, { action: "startAutomation" }, (response) => {
        if (chrome.runtime.lastError) {
            document.getElementById("status").textContent =
                "❌ Error: " + chrome.runtime.lastError.message;
        } else {
            document.getElementById("status").textContent =
                response.status || "Automation triggered";
        }
    });
});