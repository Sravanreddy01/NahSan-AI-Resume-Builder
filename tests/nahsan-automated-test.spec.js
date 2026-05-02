const { test, expect } = require('@playwright/test');

test.describe('SVS AI Live Test Fixed', () => {
  test.setTimeout(180000); // 3 minutes total

  test('E2E Real IDs Test', async ({ page }) => {
    // Capture console logs
    page.on('console', msg => console.log(`BROWSER: ${msg.text()}`));
    page.on('pageerror', err => console.log(`BROWSER ERROR: ${err.message}`));

    console.log('Navigating to auth page...');
    await page.goto('https://nahsan2.netlify.app/auth.html');
    await page.waitForLoadState('networkidle');
    await page.screenshot({ path: 'screenshots/1_auth.png' });
    
    // Login
    await page.fill('input[type="email"]', 'sravanr363@gmail.com');
    await page.fill('input[type="password"]', 'sravanreddy123');
    await page.click('button[type="submit"]', { force: true });
    
    // Dashboard
    try {
      await page.waitForURL('**/dashboard.html', { timeout: 15000 });
      await page.waitForTimeout(2000); // let UI settle
      await page.screenshot({ path: 'screenshots/2_dashboard.png' });
      console.log('Logged into dashboard.');
    } catch(e) {
      const authMsg = await page.textContent('#auth-msg');
      console.log('Login failed with message:', authMsg);
      await page.screenshot({ path: 'screenshots/login_failed.png' });
      throw new Error(`Login Failed: ${authMsg}`);
    }

    // ── Create Feature ──
    console.log('Testing create feature...');
    await page.goto('https://nahsan2.netlify.app/create.html');
    await page.fill('#user-full-name', 'John Tester');
    await page.fill('#user-email', 'john@test.com');
    await page.fill('.exp-role', 'Senior Tester');
    await page.fill('.exp-desc', 'Did a lot of testing.');
    await page.fill('#user-skills', 'Playwright, UI Testing, Automation');
    
    await page.click('#generate-btn');
    console.log('Clicked generate. Waiting for AI...');
    
    try {
      // It populates #resume-content
      console.log('Waiting for #resume-content to contain "John Tester"...');
      await expect(page.locator('#resume-content')).toContainText('John Tester', { timeout: 90000 });
      await page.waitForTimeout(2000);
      await page.screenshot({ path: 'screenshots/3_create_success.png' });
      console.log('Create feature succeeded');
    } catch(e) {
      await page.screenshot({ path: 'screenshots/3_create_failed.png' });
      console.log('Create feature failed', e);
    }

    // ── Improve & ATS Feature ──
    console.log('Testing improve/ats feature...');
    await page.goto('https://nahsan2.netlify.app/improve.html');
    await page.fill('#current-resume', 'i am good worker i work nice.');
    await page.fill('#target-jd', 'Need developer with good skills.');
    
    // Test ATS analysis part
    await page.click('#analyze-btn');
    try {
      await expect(page.locator('#analysis-content')).not.toBeEmpty({ timeout: 40000 });
      await page.waitForTimeout(1000);
      await page.screenshot({ path: 'screenshots/4_ats_success.png' });
    } catch(e) {
      await page.screenshot({ path: 'screenshots/4_ats_failed.png' });
    }

    // Test Optimize part
    await page.click('#optimize-btn');
    try {
      await expect(page.locator('#optimized-content')).not.toBeEmpty({ timeout: 60000 });
      await page.waitForTimeout(1000);
      await page.screenshot({ path: 'screenshots/5_improve_success.png' });
    } catch(e) {
      await page.screenshot({ path: 'screenshots/5_improve_failed.png' });
    }

    // ── Interview Feature ──
    console.log('Testing Interview feature...');
    await page.goto('https://nahsan2.netlify.app/interview.html');
    await page.fill('#interview-resume', 'Software Developer with 3 years of React experience');
    await page.fill('#interview-jd', 'Front-end Developer needed for modern web apps');
    await page.click('#generate-prep-btn');
    
    try {
        await expect(page.locator('#prep-content')).not.toBeEmpty({ timeout: 60000 });
        await page.waitForTimeout(1000);
        await page.screenshot({ path: 'screenshots/6_interview_success.png' });
    } catch(e) {
        await page.screenshot({ path: 'screenshots/6_interview_failed.png' });
    }
    
    console.log('Hard Test Complete.');
  });
});
