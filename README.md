# AWS Payment Automation Chrome Extension

A Chrome extension that automates the AWS payment completion process, handling the repetitive clicking steps while allowing manual OTP entry.

## Features

- Automatically clicks "Complete payment" button on the payments due page
- Automatically clicks "Verify and pay" button on the payment details page
- Automatically clicks "Proceed" button in the modal dialog
- Waits for manual OTP entry (no automation on OTP page)
- Automatically restarts the process after payment completion and redirect

## Installation

1. **Download or Clone** this repository to your local machine

2. **Open Chrome Extensions Page**
   - Navigate to `chrome://extensions/` in Chrome
   - Or go to Chrome menu > Extensions > Manage Extensions

3. **Enable Developer Mode**
   - Toggle the "Developer mode" switch in the top right corner

4. **Load the Extension**
   - Click "Load unpacked"
   - Select the folder containing these extension files
   - The extension should now appear in your extensions list

5. **Create Extension Icons** (Optional but recommended)
   - Open `create-icons.html` in Chrome and click "Generate Icons" to create the required icon files
   - Or manually create three PNG icons: `icon16.png`, `icon48.png`, and `icon128.png`
   - Place them in the same folder as the extension files
   - Note: Chrome will show a default icon if these files are missing, but it's better to have custom icons

## Usage

1. **Navigate to AWS Console**
   - Go to AWS Billing and Cost Management > Payments
   - Make sure you're on the "Payments due" page

2. **Select a Payment**
   - Select the payment you want to process by clicking the radio button

3. **Start Automation**
   - Click the extension icon in Chrome's toolbar
   - Click "Start Automation"
   - The extension will now automatically handle the clicking steps

4. **Enter OTP Manually**
   - When the OTP page appears, enter the OTP code manually
   - Click the confirm/submit button

5. **Automation Continues**
   - After payment completion and redirect back to AWS, the extension will automatically restart the process

6. **Stop Automation**
   - Click the extension icon again
   - Click "Stop Automation" to disable the automation

## How It Works

The extension uses content scripts to:
- Detect which page you're on (Payments due, Complete payment, Modal, or OTP)
- Automatically click the appropriate buttons in sequence
- Wait for manual OTP entry
- Monitor for redirects and restart the automation loop

## Files Structure

```
├── manifest.json       # Extension configuration
├── content.js          # Main automation script
├── background.js       # Background service worker
├── popup.html          # Extension popup UI
├── popup.js            # Popup functionality
└── README.md          # This file
```

## Permissions

The extension requires:
- `activeTab`: To interact with AWS console pages
- `scripting`: To inject and run content scripts
- `storage`: To save automation state
- Host permissions for AWS console domains

## Troubleshooting

- **Extension not working**: Make sure you're on the correct AWS billing pages
- **Buttons not clicking**: Check browser console (F12) for error messages
- **Automation stops**: Click the extension icon and restart automation

## Security Note

This extension only runs on AWS console domains and does not collect or transmit any personal data. All automation logic runs locally in your browser.

## License

Free to use and modify as needed.

