# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: nahsan-automated-test.spec.js >> SVS AI Live Test Fixed >> E2E Real IDs Test
- Location: tests\nahsan-automated-test.spec.js:6:3

# Error details

```
Error: Login Failed: 
```

# Page snapshot

```yaml
- generic [ref=e1]:
  - link "← Back to Home" [ref=e3] [cursor=pointer]:
    - /url: /
  - generic [ref=e4]:
    - generic [ref=e5]:
      - link "Nahsan SVS AI" [ref=e6] [cursor=pointer]:
        - /url: /
        - img "Nahsan SVS AI" [ref=e7]
      - heading "Welcome Back" [level=2] [ref=e8]
      - paragraph [ref=e9]: Please enter your details to continue
    - generic [ref=e10]:
      - generic [ref=e11] [cursor=pointer]: Log In
      - generic [ref=e12] [cursor=pointer]: Sign Up
    - generic [ref=e13]:
      - generic [ref=e14]:
        - generic [ref=e15]: Email Address
        - textbox "Email Address" [ref=e17]:
          - /placeholder: name@company.com
          - text: sravanr363@gmail.com
      - generic [ref=e18]:
        - generic [ref=e19]: Password
        - textbox "Password" [ref=e21]:
          - /placeholder: ••••••••
          - text: sravanreddy123
      - button [active] [ref=e22] [cursor=pointer]
    - button "Don't have an account? Sign Up" [ref=e24] [cursor=pointer]
```

# Test source

```ts
  1   | const { test, expect } = require('@playwright/test');
  2   | 
  3   | test.describe('SVS AI Live Test Fixed', () => {
  4   |   test.setTimeout(180000); // 3 minutes total
  5   | 
  6   |   test('E2E Real IDs Test', async ({ page }) => {
  7   |     // Capture console logs
  8   |     page.on('console', msg => console.log(`BROWSER: ${msg.text()}`));
  9   |     page.on('pageerror', err => console.log(`BROWSER ERROR: ${err.message}`));
  10  | 
  11  |     console.log('Navigating to auth page...');
  12  |     await page.goto('https://nahsan2.netlify.app/auth.html');
  13  |     await page.waitForLoadState('networkidle');
  14  |     await page.screenshot({ path: 'screenshots/1_auth.png' });
  15  |     
  16  |     // Login
  17  |     await page.fill('input[type="email"]', 'sravanr363@gmail.com');
  18  |     await page.fill('input[type="password"]', 'sravanreddy123');
  19  |     await page.click('button[type="submit"]', { force: true });
  20  |     
  21  |     // Dashboard
  22  |     try {
  23  |       await page.waitForURL('**/dashboard.html', { timeout: 15000 });
  24  |       await page.waitForTimeout(2000); // let UI settle
  25  |       await page.screenshot({ path: 'screenshots/2_dashboard.png' });
  26  |       console.log('Logged into dashboard.');
  27  |     } catch(e) {
  28  |       const authMsg = await page.textContent('#auth-msg');
  29  |       console.log('Login failed with message:', authMsg);
  30  |       await page.screenshot({ path: 'screenshots/login_failed.png' });
> 31  |       throw new Error(`Login Failed: ${authMsg}`);
      |             ^ Error: Login Failed: 
  32  |     }
  33  | 
  34  |     // ── Create Feature ──
  35  |     console.log('Testing create feature...');
  36  |     await page.goto('https://nahsan2.netlify.app/create.html');
  37  |     await page.fill('#user-full-name', 'John Tester');
  38  |     await page.fill('#user-email', 'john@test.com');
  39  |     await page.fill('.exp-role', 'Senior Tester');
  40  |     await page.fill('.exp-desc', 'Did a lot of testing.');
  41  |     await page.fill('#user-skills', 'Playwright, UI Testing, Automation');
  42  |     
  43  |     await page.click('#generate-btn');
  44  |     console.log('Clicked generate. Waiting for AI...');
  45  |     
  46  |     try {
  47  |       // It populates #resume-content
  48  |       console.log('Waiting for #resume-content to contain "John Tester"...');
  49  |       await expect(page.locator('#resume-content')).toContainText('John Tester', { timeout: 90000 });
  50  |       await page.waitForTimeout(2000);
  51  |       await page.screenshot({ path: 'screenshots/3_create_success.png' });
  52  |       console.log('Create feature succeeded');
  53  |     } catch(e) {
  54  |       await page.screenshot({ path: 'screenshots/3_create_failed.png' });
  55  |       console.log('Create feature failed', e);
  56  |     }
  57  | 
  58  |     // ── Improve & ATS Feature ──
  59  |     console.log('Testing improve/ats feature...');
  60  |     await page.goto('https://nahsan2.netlify.app/improve.html');
  61  |     await page.fill('#current-resume', 'i am good worker i work nice.');
  62  |     await page.fill('#target-jd', 'Need developer with good skills.');
  63  |     
  64  |     // Test ATS analysis part
  65  |     await page.click('#analyze-btn');
  66  |     try {
  67  |       await expect(page.locator('#analysis-content')).not.toBeEmpty({ timeout: 40000 });
  68  |       await page.waitForTimeout(1000);
  69  |       await page.screenshot({ path: 'screenshots/4_ats_success.png' });
  70  |     } catch(e) {
  71  |       await page.screenshot({ path: 'screenshots/4_ats_failed.png' });
  72  |     }
  73  | 
  74  |     // Test Optimize part
  75  |     await page.click('#optimize-btn');
  76  |     try {
  77  |       await expect(page.locator('#optimized-content')).not.toBeEmpty({ timeout: 60000 });
  78  |       await page.waitForTimeout(1000);
  79  |       await page.screenshot({ path: 'screenshots/5_improve_success.png' });
  80  |     } catch(e) {
  81  |       await page.screenshot({ path: 'screenshots/5_improve_failed.png' });
  82  |     }
  83  | 
  84  |     // ── Interview Feature ──
  85  |     console.log('Testing Interview feature...');
  86  |     await page.goto('https://nahsan2.netlify.app/interview.html');
  87  |     await page.fill('#interview-resume', 'Software Developer with 3 years of React experience');
  88  |     await page.fill('#interview-jd', 'Front-end Developer needed for modern web apps');
  89  |     await page.click('#generate-prep-btn');
  90  |     
  91  |     try {
  92  |         await expect(page.locator('#prep-content')).not.toBeEmpty({ timeout: 60000 });
  93  |         await page.waitForTimeout(1000);
  94  |         await page.screenshot({ path: 'screenshots/6_interview_success.png' });
  95  |     } catch(e) {
  96  |         await page.screenshot({ path: 'screenshots/6_interview_failed.png' });
  97  |     }
  98  |     
  99  |     console.log('Hard Test Complete.');
  100 |   });
  101 | });
  102 | 
```