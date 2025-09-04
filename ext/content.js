// Auto-run hospital automation when script is injected
const CONFIG = {
    username: "admin",
    password: "Admin123",
    location: "Inpatient Ward",
    patientSearch: "salley sue",
    formName: "Vitals"
};

function log(text) {
    console.log("[Hospital Automation]: " + text);
    try {
        chrome.runtime.sendMessage({ action: "log", text });
    } catch (e) {
        console.log("Message send failed:", e);
    }
}

async function waitForSelector(selector, timeout = 5000) {
    return new Promise((resolve, reject) => {
        const el = document.querySelector(selector);
        if (el) return resolve(el);

        const obs = new MutationObserver(() => {
            const e = document.querySelector(selector);
            if (e) {
                obs.disconnect();
                resolve(e);
            }
        });

        obs.observe(document, { childList: true, subtree: true });

        setTimeout(() => {
            obs.disconnect();
            reject(new Error("Timeout waiting for: " + selector));
        }, timeout);
    });
}

function selectLocation(name) {
    const locations = document.querySelectorAll("#sessionLocation li");
    for (let li of locations) {
        if (li.textContent.trim().includes(name)) {
            li.click();
            log("Selected location: " + name);
            return true;
        }
    }
    log("Location not found: " + name);
    return false;
}

async function loginFlow() {
    try {
        if (location.href.includes("login")) {
            log("On login page - filling credentials");

            const usernameField = document.querySelector("#username");
            const passwordField = document.querySelector("#password");

            if (usernameField && passwordField) {
                usernameField.value = CONFIG.username;
                passwordField.value = CONFIG.password;

                if (selectLocation(CONFIG.location)) {
                    await new Promise(resolve => setTimeout(resolve, 1000));

                    const loginButton = document.querySelector("#loginButton");
                    if (loginButton) {
                        loginButton.click();
                        log("Login submitted - waiting for redirect");

                        await new Promise(resolve => setTimeout(resolve, 4000));
                        return true;
                    }
                }
            }
        }
        return false;
    } catch (e) {
        log("Login error: " + e.message);
        return false;
    }
}

async function navigateToPatient() {
    try {
        log("Looking for Find Patient link");
        const patientLink = await waitForSelector('a[href*="findPatient"]', 10000);
        patientLink.click();
        log("Clicked Find Patient - waiting for page load");

        await new Promise(resolve => setTimeout(resolve, 3000));
        return true;
    } catch (e) {
        log("Error in navigateToPatient: " + e.message);
        return false;
    }
}

async function searchPatient() {
    try {
        log("Looking for patient search box");
        const searchBox = await waitForSelector("#patient-search", 10000);

        searchBox.value = CONFIG.patientSearch;
        searchBox.dispatchEvent(new Event("input", { bubbles: true }));
        searchBox.dispatchEvent(new Event("change", { bubbles: true }));

        log("Entered search term: " + CONFIG.patientSearch);

        await new Promise(resolve => setTimeout(resolve, 3000));

        const firstResult = document.querySelector(".odd");
        if (firstResult) {
            firstResult.click();
            log("Opened first patient record");
            return true;
        } else {
            log("No search results found");
            return false;
        }
    } catch (e) {
        log("Error in searchPatient: " + e.message);
        return false;
    }
}

// Main automation function
async function runAutomation() {
    log("🚀 Starting hospital automation");

    try {
        let success = false;


        log("Starting from login page");
        success = await loginFlow();

        if (success) {
            success = await navigateToPatient();
            if (success) {
                success = await searchPatient();
            }
        }


        if (success) {
            log("✅ Automation completed successfully");
        } else {
            log("❌ Automation failed at some step");
        }
    } catch (error) {
        log("💥 Automation error: " + error.message);
    }
}

// 🔑 Listener for popup trigger
// chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
//     if (request.action === "startAutomation") {
//         log("📨 Received start automation message");
//         runAutomation();
//         sendResponse({ status: "started" });
//     }
//     return true;
// });
window.addEventListener("load", () => {
    runAutomation();
});