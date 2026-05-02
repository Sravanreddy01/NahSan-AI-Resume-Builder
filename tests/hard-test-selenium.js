const { Builder, By, until, logging } = require('selenium-webdriver');
const chrome = require('selenium-webdriver/chrome');
const fs = require('fs');
const path = require('path');

async function runHardTest() {
    const screenshotDir = './selenium_results';
    if (!fs.existsSync(screenshotDir)) fs.mkdirSync(screenshotDir);

    let options = new chrome.Options();
    options.addArguments('--headless'); 
    options.addArguments('--window-size=1920,1080');
    options.addArguments('--no-sandbox');
    options.addArguments('--disable-dev-shm-usage');
    
    // Enable logging
    let loggingPrefs = new logging.Preferences();
    loggingPrefs.setLevel(logging.Type.BROWSER, logging.Level.ALL);
    options.setLoggingPrefs(loggingPrefs);

    let driver = await new Builder()
        .forBrowser('chrome')
        .setChromeOptions(options)
        .build();

    const saveScreenshot = async (name) => {
        let image = await driver.takeScreenshot();
        fs.writeFileSync(path.join(screenshotDir, `${name}.png`), image, 'base64');
        console.log(`📸 Screenshot saved: ${name}.png`);
        
        let logs = await driver.manage().logs().get(logging.Type.BROWSER);
        if (logs.length > 0) {
            console.log(`📡 BROWSER LOGS [${name}]:`);
            logs.forEach(log => console.log(`   [${log.level.name}] ${log.message}`));
        }
    };

    try {
        console.log('🚀 Starting Selenium Hard Test on: https://nahsan5.netlify.app');

        // ── 1. LOGIN TEST ──
        await driver.get('https://nahsan5.netlify.app/auth.html');
        await driver.wait(until.elementLocated(By.id('email')), 10000);

        // Disable animations for stability
        await driver.executeScript(() => {
            const style = document.createElement('style');
            style.innerHTML = `
                * {
                    transition: none !important;
                    animation: none !important;
                }
            `;
            document.head.appendChild(style);
        });

        // DIAGNOSTIC CHECK
        console.log('🔍 Running Diagnostic on Libraries...');
        let diag = await driver.executeScript(() => {
            return {
                supabaseDefined: typeof window.supabase !== 'undefined',
                supabaseIsClient: !!(window.supabase && window.supabase.auth),
                puterDefined: typeof window.puter !== 'undefined',
                url: window.location.href
            };
        });
        console.log('📊 Diagnostic Results:', JSON.stringify(diag, null, 2));

        if (!diag.supabaseIsClient) {
            console.log('🚨 Supabase Client is NOT valid!');
        }

        console.log('🔑 Attempting Login...');
        let emailField = await driver.wait(until.elementIsVisible(driver.findElement(By.id('email'))), 10000);
        await emailField.sendKeys('sravanr363@gmail.com');

        let passwordField = await driver.wait(until.elementIsVisible(driver.findElement(By.id('password'))), 10000);
        await passwordField.sendKeys('sravanreddy123');

        let submitBtn = await driver.findElement(By.id('auth-submit-btn'));
        try {
            await submitBtn.click();
        } catch (e) {
            console.log('⚠️ Standard click failed, using JS click fallback...');
            await driver.executeScript("arguments[0].click();", submitBtn);
        }

        // Wait for URL change to dashboard
        try {
            await driver.wait(until.urlContains('dashboard.html'), 20000);
            console.log('✅ Login Successful: Redirected to Dashboard');
        } catch (e) {
            console.log('❌ Login Failed or Timeout. Checking error message...');
            let errMsg = await driver.findElement(By.id('auth-msg')).getText();
            console.log('BROWSER ERROR MSG:', errMsg || 'No error message displayed.');
            await saveScreenshot('fail_login');
            throw new Error('Terminating test: Auth failed.');
        }
        await saveScreenshot('1_dashboard');

        // ── 2. CREATE RESUME TEST ──
        console.log('📂 Testing Resume Creation...');
        await driver.get('https://nahsan5.netlify.app/create.html');
        await driver.wait(until.elementLocated(By.id('user-full-name')), 10000);

        console.log('🔍 Create Page Diagnostic:');
        diag = await driver.executeScript(() => {
            return {
                supabaseDefined: typeof window.supabase !== 'undefined',
                supabaseIsClient: !!(window.supabase && window.supabase.auth),
                puterDefined: typeof window.puter !== 'undefined',
                url: window.location.href
            };
        });
        console.log('📊 Diagnostic Results:', JSON.stringify(diag, null, 2));

        await driver.findElement(By.id('user-full-name')).sendKeys('Selenium Hard Tester');
        await driver.findElement(By.id('user-email')).sendKeys('tester@antigravity.ai');
        await driver.findElement(By.id('user-skills')).sendKeys('Automated Testing, Selenium, AI Integration, Hard Stress Testing');
        
        // Fill a job description to trigger better tailoring
        await driver.findElement(By.id('job-desc')).sendKeys('Looking for an expert automated tester who loves breaking things.');

        console.log('✨ Triggering AI Generation...');
        await driver.findElement(By.id('generate-btn')).click();

        // Hard wait for AI generation (it can be slow)
        console.log('⏳ Waiting for AI to build the resume mastermind (up to 120s)...');
        let resumeContent = driver.findElement(By.id('resume-content'));
        await driver.wait(async () => {
            let text = await resumeContent.getText();
            return text.includes('Selenium Hard Tester');
        }, 150000);
        
        // Wait for loader to disappear and gen-text to be visible
        console.log('⏳ Waiting for button to reset...');
        let genLoader = driver.findElement(By.id('gen-loader'));
        await driver.wait(async () => {
            let isHidden = await genLoader.getAttribute('class');
            return isHidden.includes('hidden');
        }, 60000);
        
        console.log('✅ Resume Generation Fully Completed!');
        await saveScreenshot('2_resume_created');

        // ── 3. ATS SCANNER TEST ──
        console.log('📊 Testing ATS Analysis...');
        await driver.findElement(By.id('ats-btn')).click();
        
        await driver.wait(until.elementLocated(By.id('ats-results')), 10000);
        let atsVisible = await driver.findElement(By.id('ats-results')).isDisplayed();
        if (atsVisible) {
            console.log('⏳ Waiting for ATS Score to calculate...');
            await driver.wait(async () => {
                let content = await driver.findElement(By.id('ats-content')).getText();
                return content.length > 20; 
            }, 120000);
            console.log('✅ ATS Score generated!');
        }
        await saveScreenshot('3_ats_results');

        // ── 4. IMPROVE FEATURE TEST ──
        console.log('✦ Testing AI Improve Feature...');
        // We go to the dedicated improve page for a hard test
        await driver.get('https://nahsan5.netlify.app/improve.html');
        await driver.wait(until.elementLocated(By.id('current-resume')), 10000);
        
        await driver.findElement(By.id('current-resume')).sendKeys('i am a student and i want a job. i know some python and html.');
        await driver.findElement(By.id('target-jd')).sendKeys('Software Engineer with experience in Python and web development.');
        
        await driver.findElement(By.id('optimize-btn')).click();
        console.log('⏳ Waiting for Resume Optimization...');
        
        await driver.wait(until.elementLocated(By.id('optimized-content')), 150000);
        await driver.wait(async () => {
            let optimizedText = await driver.findElement(By.id('optimized-content')).getText();
            return optimizedText.length > 50;
        }, 150000);
        
        console.log('✅ AI Improvement Succeeded!');
        await saveScreenshot('4_improve_complete');

        // ── 5. INTERVIEW PREP TEST ──
        console.log('🎤 Testing Interview Coach...');
        await driver.get('https://nahsan5.netlify.app/interview.html');
        await driver.wait(until.elementLocated(By.id('interview-resume')), 10000);
        
        await driver.findElement(By.id('interview-resume')).sendKeys('Senior Developer with 10 years experience.');
        await driver.findElement(By.id('interview-jd')).sendKeys('Architect for high-scale resume builders.');
        
        await driver.findElement(By.id('generate-prep-btn')).click();
        console.log('⏳ Generating Interview Strategy...');
        
        await driver.wait(async () => {
            let prepText = await driver.findElement(By.id('prep-content')).getText();
            return prepText.length > 50;
        }, 120000);
        
        console.log('✅ Interview Prep generated!');
        await saveScreenshot('5_interview_prep');

        console.log('\n🏆 ALL HARD TESTS PASSED SUCCESSFULLY! 🏆');

    } catch (err) {
        console.error('🔥 CRITICAL TEST FAILURE:', err.message);
        await saveScreenshot('final_failure_state');
    } finally {
        await driver.quit();
        console.log('🛑 Driver quit. Test finished.');
    }
}

runHardTest();
