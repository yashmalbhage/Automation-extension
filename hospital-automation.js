const { chromium } = require('playwright');
const fs = require('fs').promises;
const path = require('path');

class HospitalAutomation {
    constructor(config = {}) {
        this.config = {
            headless: true,
            sessionStorage: './sessions',
            maxConcurrency: 10,
            timeout: 30000,
            retryAttempts: 3,
            ...config
        };

        this.browserContext = null;
        this.page = null;
        this.isLoggedIn = false;
        this.sessionFile = null;
    }

    async initializeWithSession(sessionId) {
        try {
            this.sessionFile = path.join(this.config.sessionStorage, `${sessionId}.json`);

            const browser = await chromium.launch({
                headless: this.config.headless,
                args: [
                    '--no-sandbox',
                    '--disable-setuid-sandbox',
                    '--disable-dev-shm-usage',
                    '--disable-background-timer-throttling',
                    '--disable-backgrounding-occluded-windows',
                    '--disable-renderer-backgrounding'
                ]
            });

            let contextOptions = {
                viewport: { width: 1280, height: 720 },
                userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
            };

            if (await this.sessionExists()) {
                const sessionData = await this.loadSession();
                contextOptions.storageState = sessionData;
                this.isLoggedIn = true;
                console.log(`[HOSPITAL] ✅ Loaded existing session: ${sessionId}`);
            }

            this.browserContext = await browser.newContext(contextOptions);
            this.page = await this.browserContext.newPage();

            return this;
        } catch (error) {
            console.error('[HOSPITAL] ❌ Session initialization failed:', error);
            throw error;
        }
    }

    async checkLoginStatus(hospitalUrl) {
        try {
            await this.page.goto(hospitalUrl, { waitUntil: 'networkidle' });

            const loginChecks = await this.page.evaluate(() => {
                return {
                    hasLoginForm: !!document.querySelector('#authUser, input[type="password"]'),
                    hasLoggedInElements: !!document.querySelector('.user-info, .logout, a[href*="logout"]'),
                    hasPatientMenu: !!document.querySelector('a:has-text("Patient"), a:has-text("Charts")'),
                    currentUrl: window.location.href,
                    pageTitle: document.title
                };
            });

            this.isLoggedIn = !loginChecks.hasLoginForm &&
                (loginChecks.hasLoggedInElements || loginChecks.hasPatientMenu);

            console.log(`[HOSPITAL] Login status: ${this.isLoggedIn ? 'LOGGED_IN' : 'NEEDS_LOGIN'}`);
            return this.isLoggedIn;

        } catch (error) {
            console.error('[HOSPITAL] Login check failed:', error);
            return false;
        }
    }

    async runFullAutomation(inputs) {
        const {
            hospitalUrl,
            credentials,
            customerName,
            patientName,
            visitFormName,
            saharaCommand
        } = inputs;

        console.log('[HOSPITAL] 🚀 Starting full automation sequence...');

        try {
            const isLoggedIn = await this.checkLoginStatus(hospitalUrl);

            if (!isLoggedIn) {
                await this.performLogin(credentials);
                await this.saveSession();
            }

            await this.handleOKConfirmation();
            await this.selectCustomer(customerName);
            await this.navigateToPatientCharts();
            await this.searchPatient(patientName);
            await this.selectVisitForm(visitFormName);
            await this.triggerSahara(saharaCommand);

            console.log('[HOSPITAL] ✅ Automation completed successfully');
            return { success: true, message: 'Automation completed' };

        } catch (error) {
            console.error('[HOSPITAL] ❌ Automation failed:', error);

            if (this.config.retryAttempts > 0) {
                console.log(`[HOSPITAL] 🔄 Retrying... ${this.config.retryAttempts} attempts left`);
                this.config.retryAttempts--;
                await this.delay(5000);
                return this.runFullAutomation(inputs);
            }

            throw error;
        }
    }

    async performLogin(credentials) {
        console.log('[HOSPITAL] Performing login...');

        await this.page.waitForSelector('#authUser', { timeout: this.config.timeout });

        await this.page.fill('#authUser', credentials.username);
        await this.page.fill('#clearPass', credentials.password);
        await this.page.click('button[type="submit"]');

        await this.page.waitForFunction(
            () => !document.querySelector('#authUser') ||
            document.querySelector('.user-info, .logout'), { timeout: this.config.timeout }
        );

        this.isLoggedIn = true;
        console.log('[HOSPITAL] ✅ Login successful');
    }

    async handleOKConfirmation() {
        try {
            const okButton = this.page.locator('button:has-text("OK")').first();
            if (await okButton.isVisible({ timeout: 5000 })) {
                await okButton.click();
                console.log('[HOSPITAL] ✅ OK confirmation handled');
                await this.delay(1000);
            }
        } catch (error) {
            console.log('[HOSPITAL] ⚠️ No OK confirmation found (expected)');
        }
    }

    async selectCustomer(customerName) {
        console.log(`[HOSPITAL] Selecting customer: ${customerName}`);

        const strategies = [
            () => this.page.selectOption('select', { label: customerName }),
            () => this.page.click(`option:has-text("${customerName}")`),
            () => this.page.click(`li:has-text("${customerName}")`),
            () => this.page.click(`div:has-text("${customerName}")`)
        ];

        for (const strategy of strategies) {
            try {
                await strategy();
                console.log('[HOSPITAL] ✅ Customer selected');
                await this.delay(1000);
                return;
            } catch (error) {
                continue;
            }
        }

        console.warn('[HOSPITAL] ⚠️ Customer selection not found');
    }

    async navigateToPatientCharts() {
        console.log('[HOSPITAL] Navigating to Patient Charts...');

        await this.page.click('a:has-text("Patient"), button:has-text("Patient")');
        await this.delay(500);

        await this.page.click('a:has-text("Patient Charts"), a:has-text("Charts")');
        await this.delay(2000);

        console.log('[HOSPITAL] ✅ Navigated to Patient Charts');
    }

    async searchPatient(patientName) {
        console.log(`[HOSPITAL] Searching for patient: ${patientName}`);

        const searchInput = this.page.locator('input[type="text"]').first();
        await searchInput.fill(patientName);

        try {
            await this.page.keyboard.press('Enter');
        } catch {
            await this.page.click('button[type="submit"], .search-button');
        }

        await this.delay(2000);
        console.log('[HOSPITAL] ✅ Patient search completed');
    }

    async selectVisitForm(visitFormName) {
        console.log(`[HOSPITAL] Selecting visit form: ${visitFormName}`);

        await this.page.click(`table tr:has-text("${visitFormName}"), .visit-row:has-text("${visitFormName}")`);
        await this.delay(2000);

        console.log('[HOSPITAL] ✅ Visit form selected');
    }

    async triggerSahara(saharaCommand) {
        console.log('[HOSPITAL] Triggering Sahara...');

        if (saharaCommand) {
            const { exec } = require('child_process');
            const util = require('util');
            const execPromise = util.promisify(exec);

            try {
                await execPromise(saharaCommand);
                console.log('[HOSPITAL] ✅ Sahara triggered successfully');
            } catch (error) {
                console.warn('[HOSPITAL] ⚠️ Sahara trigger failed:', error.message);
            }
        } else {
            await this.page.keyboard.press('Control+Shift+S');
            console.log('[HOSPITAL] ✅ Sahara keyboard shortcut sent');
        }
    }

    async sessionExists() {
        try {
            await fs.access(this.sessionFile);
            return true;
        } catch {
            return false;
        }
    }

    async loadSession() {
        const sessionData = await fs.readFile(this.sessionFile, 'utf-8');
        return JSON.parse(sessionData);
    }

    async saveSession() {
        if (!this.sessionFile) return;

        const sessionData = await this.browserContext.storageState();
        await fs.mkdir(path.dirname(this.sessionFile), { recursive: true });
        await fs.writeFile(this.sessionFile, JSON.stringify(sessionData, null, 2));

        console.log('[HOSPITAL] ✅ Session saved');
    }

    async delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    async cleanup() {
        if (this.browserContext) {
            await this.browserContext.close();
        }
    }
}

class HospitalAutomationCluster {
    constructor(maxWorkers = 10) {
        this.maxWorkers = maxWorkers;
        this.workers = [];
        this.taskQueue = [];
        this.sessionManager = new Map();
    }

    async processTask(task) {
        const sessionId = task.sessionId || `session_${Date.now()}_${Math.random()}`;

        if (this.sessionManager.has(sessionId)) {
            const worker = this.sessionManager.get(sessionId);
            return await worker.runFullAutomation(task.inputs);
        }

        const worker = new HospitalAutomation({
            headless: true,
            sessionStorage: './shared_sessions'
        });

        await worker.initializeWithSession(sessionId);
        this.sessionManager.set(sessionId, worker);

        try {
            const result = await worker.runFullAutomation(task.inputs);
            return result;
        } finally {
            setTimeout(() => {
                worker.cleanup();
                this.sessionManager.delete(sessionId);
            }, 300000);
        }
    }

    async handleAPIRequest(taskData) {
        return new Promise((resolve) => {
            this.taskQueue.push({...taskData, resolve });
            this.processQueue();
        });
    }

    async processQueue() {
        if (this.workers.length < this.maxWorkers && this.taskQueue.length > 0) {
            const task = this.taskQueue.shift();

            const workerPromise = this.processTask(task)
                .then(result => {
                    task.resolve(result);
                })
                .catch(error => {
                    task.resolve({ success: false, error: error.message });
                })
                .finally(() => {
                    this.workers = this.workers.filter(w => w !== workerPromise);
                    this.processQueue();
                });

            this.workers.push(workerPromise);
        }
    }
}

module.exports = { HospitalAutomation, HospitalAutomationCluster };