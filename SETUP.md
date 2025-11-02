# Quick Setup Guide

## Before Installing

The extension requires icon files. You have two options:

### Option 1: Generate Icons (Easiest)
1. Open `create-icons.html` in Chrome
2. Click "Generate Icons" button
3. This will download three PNG files (`icon16.png`, `icon48.png`, `icon128.png`)
4. Move these files to the extension folder (same folder as `manifest.json`)

### Option 2: Use Default Icons (Quick Test)
If you want to test without icons first, you can temporarily comment out the icon sections in `manifest.json`. The extension will still work, but Chrome will show a default icon.

## Installation Steps

1. Generate or create the icon files (see above)
2. Open Chrome and go to `chrome://extensions/`
3. Enable "Developer mode" (toggle in top right)
4. Click "Load unpacked"
5. Select the folder containing the extension files
6. The extension is now installed!

## First Use

1. Navigate to AWS Console > Billing > Payments
2. Select a payment to process
3. Click the extension icon in Chrome toolbar
4. Click "Start Automation"
5. The extension will automatically handle clicking through the steps
6. Enter OTP manually when prompted
7. After redirect, automation will continue automatically

