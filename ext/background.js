chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (msg.action === "log") {
        console.log("EXT-LOG:", msg.text);
    }
});