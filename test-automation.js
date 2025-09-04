const { HospitalAutomation } = require('./hospital-automation');

async function testAutomation() {
    const automation = new HospitalAutomation({ headless: false }); // Visual for testing

    try {
        await automation.initializeWithSession('test_session');

        const result = await automation.runFullAutomation({
            hospitalUrl: 'https://demo.openmrs.org/openmrs/login.htm',
            credentials: {
                username: 'admin',
                password: 'admin'
            },
            customerName: 'Acme Hospital – Pune',
            patientName: 'John Doe',
            visitFormName: 'Initial Assessment',
            saharaCommand: null
        });

        console.log('Test Result:', result);

    } catch (error) {
        console.error('Test Failed:', error);
    } finally {
        await automation.cleanup();
    }
}

if (require.main === module) {
    testAutomation();
}