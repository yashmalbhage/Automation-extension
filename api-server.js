const express = require('express');
const { HospitalAutomationCluster } = require('./hospital-automation');

const app = express();
app.use(express.json());

const automationCluster = new HospitalAutomationCluster(100);

app.post('/api/automate-hospital', async(req, res) => {
    try {
        const {
            hospitalUrl,
            credentials,
            customerName,
            patientName,
            visitFormName,
            sessionId
        } = req.body;

        const result = await automationCluster.handleAPIRequest({
            sessionId: sessionId || `session_${Date.now()}`,
            inputs: {
                hospitalUrl,
                credentials,
                customerName,
                patientName,
                visitFormName,
                saharaCommand: 'node sahara-cli.js --start-form-filling'
            }
        });

        res.json(result);
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

app.get('/api/health', (req, res) => {
    res.json({
        status: 'healthy',
        workers: automationCluster.workers.length,
        sessions: automationCluster.sessionManager.size,
        queue: automationCluster.taskQueue.length
    });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Hospital Automation API running on port ${PORT}`);
});