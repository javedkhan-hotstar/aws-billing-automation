// AWS Payment Automation Background Service Worker

chrome.runtime.onInstalled.addListener(() => {
  console.log('AWS Payment Automation extension installed');
  
  // Set default state
  chrome.storage.local.set({ automationEnabled: false });
});

// Listen for messages from content script or popup
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'checkStatus') {
    chrome.storage.local.get(['automationEnabled'], (result) => {
      sendResponse({ enabled: result.automationEnabled || false });
    });
    return true;
  }
});

