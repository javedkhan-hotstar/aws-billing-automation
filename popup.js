// Popup script for AWS Payment Automation

document.addEventListener('DOMContentLoaded', () => {
  const statusDiv = document.getElementById('status');
  const toggleBtn = document.getElementById('toggleBtn');

  // Check current status
  chrome.storage.local.get(['automationEnabled'], (result) => {
    updateUI(result.automationEnabled || false);
  });

  // Toggle button click
  toggleBtn.addEventListener('click', () => {
    chrome.storage.local.get(['automationEnabled'], (result) => {
      const newState = !(result.automationEnabled || false);
      
      chrome.storage.local.set({ automationEnabled: newState }, () => {
        // Send message to all tabs with AWS console
        chrome.tabs.query({ url: ['https://*.console.aws.amazon.com/*', 'https://*.aws.amazon.com/*'] }, (tabs) => {
          tabs.forEach(tab => {
            chrome.tabs.sendMessage(tab.id, {
              action: newState ? 'startAutomation' : 'stopAutomation'
            });
          });
        });
        
        updateUI(newState);
      });
    });
  });

  function updateUI(enabled) {
    if (enabled) {
      statusDiv.textContent = 'Status: Active';
      statusDiv.className = 'status active';
      toggleBtn.textContent = 'Stop Automation';
      toggleBtn.className = 'stop';
    } else {
      statusDiv.textContent = 'Status: Inactive';
      statusDiv.className = 'status inactive';
      toggleBtn.textContent = 'Start Automation';
      toggleBtn.className = 'start';
    }
  }

  // Listen for storage changes (in case status changes from other sources)
  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName === 'local' && changes.automationEnabled) {
      updateUI(changes.automationEnabled.newValue);
    }
  });
});

