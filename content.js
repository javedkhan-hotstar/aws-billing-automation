// AWS Payment Automation Content Script
// Detects current page and performs automated actions

(function() {
  'use strict';

  let automationActive = false;
  let currentStep = null;
  let retryCount = 0;
  const MAX_RETRIES = 5;
  const RETRY_DELAY = 2000;

  // Check if automation is enabled from storage
  chrome.storage.local.get(['automationEnabled'], (result) => {
    automationActive = result.automationEnabled || false;
    if (automationActive) {
      console.log('AWS Payment Automation: Enabled');
      startAutomation();
    }
  });

  // Listen for messages from popup/background
  chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'startAutomation') {
      automationActive = true;
      chrome.storage.local.set({ automationEnabled: true });
      startAutomation();
      sendResponse({ success: true });
    } else if (request.action === 'stopAutomation') {
      automationActive = false;
      chrome.storage.local.set({ automationEnabled: false });
      sendResponse({ success: true });
    }
    return true;
  });

  function startAutomation() {
    if (!automationActive) return;

    // Small delay to ensure page is fully loaded
    setTimeout(() => {
      detectPageAndExecute();
    }, 1000);
  }

  function detectPageAndExecute() {
    const url = window.location.href;
    const path = window.location.pathname + window.location.hash;

    console.log('AWS Payment Automation: Current URL:', url);

    // Page 1: Payments due page - Click "Complete payment" button
    if (path.includes('/billing/home') && !path.includes('complete-payment')) {
      currentStep = 'page1';
      clickCompletePaymentButton();
    }
    // Page 2: Complete payment page - Click "Verify and pay" button
    else if (path.includes('complete-payment')) {
      currentStep = 'page2';
      
      // Check if modal is open (Page 3) - improved detection with multiple strategies
      let proceedModal = null;
      const modalSelectors = [
        '[role="dialog"]',
        '.awsui-modal',
        '.modal',
        '[class*="modal"]',
        '[class*="dialog"]',
        '[class*="Modal"]',
        'div[aria-modal="true"]'
      ];
      
      for (const selector of modalSelectors) {
        const modals = document.querySelectorAll(selector);
        for (const m of modals) {
          const styles = window.getComputedStyle(m);
          const isVisible = m.offsetParent !== null && 
                          styles.display !== 'none' && 
                          styles.visibility !== 'hidden' &&
                          styles.opacity !== '0';
          if (isVisible) {
            // Check if modal contains text about "bank's website" or "proceed"
            const modalText = m.textContent.toLowerCase();
            if (modalText.includes('proceed') || modalText.includes("bank's website") || modalText.includes('bank website')) {
              proceedModal = m;
              break;
            }
            // If no text match but modal is visible, still consider it
            if (!proceedModal) {
              proceedModal = m;
            }
          }
        }
        if (proceedModal) break;
      }
      
      const isModalVisible = proceedModal !== null;
      
      if (isModalVisible) {
        currentStep = 'page3';
        console.log('AWS Payment Automation: Modal detected, proceeding to click Proceed button');
        clickProceedButton();
      } else {
        console.log('AWS Payment Automation: No modal detected, clicking Verify and Pay button');
        clickVerifyAndPayButton();
      }
    }
    // OTP page detection - wait for user input
    else if (url.includes('hdfc.bank.in') || url.includes('otp') || document.querySelector('input[type="text"][placeholder*="OTP" i]')) {
      currentStep = 'otp';
      console.log('AWS Payment Automation: OTP page detected - waiting for manual entry');
      // Wait for redirect back to AWS
      waitForRedirect();
    }
  }

  // Step 1: Click "Complete payment" button on payments due page
  function clickCompletePaymentButton() {
    console.log('AWS Payment Automation: Step 1 - Looking for "Complete payment" button');
    
    const buttons = Array.from(document.querySelectorAll('button, a'));
    
    // Try multiple selectors for the "Complete payment" button
    const completePaymentBtn = buttons.find(btn => {
      const text = btn.textContent.trim().toLowerCase();
      return text.includes('complete payment') || 
             text === 'complete payment' ||
             (btn.getAttribute('aria-label') && btn.getAttribute('aria-label').toLowerCase().includes('complete payment'));
    });

    // Also try finding by data attributes or class names
    const altSelectors = [
      'button[data-testid*="complete"]',
      'button[aria-label*="complete"]',
      'button:has-text("Complete payment")',
      '.awsui-button:has-text("Complete payment")'
    ];

    let button = completePaymentBtn;

    if (!button) {
      for (const selector of altSelectors) {
        try {
          button = document.querySelector(selector);
          if (button) break;
        } catch (e) {
          // Selector not supported, continue
        }
      }
    }

    if (button && button.offsetParent !== null) {
      console.log('AWS Payment Automation: Found "Complete payment" button, clicking...');
      button.click();
      retryCount = 0;
    } else {
      console.log('AWS Payment Automation: "Complete payment" button not found, retrying...');
      if (retryCount < MAX_RETRIES) {
        retryCount++;
        setTimeout(() => clickCompletePaymentButton(), RETRY_DELAY);
      }
    }
  }

  // Step 2: Click "Verify and pay" button on complete payment page
  function clickVerifyAndPayButton() {
    console.log('AWS Payment Automation: Step 2 - Looking for "Verify and pay" button');
    
    // Try multiple selectors in order of reliability
    let verifyPayBtn = null;
    
    // 1. Try data-testid first (most reliable)
    verifyPayBtn = document.querySelector('button[data-testid="submit-payment-button"]');
    
    // 2. Try by text content with more flexible matching
    if (!verifyPayBtn) {
      const buttons = Array.from(document.querySelectorAll('button, a, [role="button"]'));
      verifyPayBtn = buttons.find(btn => {
        const text = btn.textContent.trim().toLowerCase();
        const ariaLabel = btn.getAttribute('aria-label')?.toLowerCase() || '';
        return text.includes('verify and pay') || 
               text === 'verify and pay' ||
               text.includes('verify') && text.includes('pay') ||
               ariaLabel.includes('verify and pay') ||
               ariaLabel.includes('verify') && ariaLabel.includes('pay');
      });
    }
    
    // 3. Try by button type and class patterns (AWS UI patterns)
    if (!verifyPayBtn) {
      verifyPayBtn = document.querySelector('button[type="button"].awsui-button, button.awsui-button[aria-label*="Verify"]');
    }

    // 4. Try finding button with orange background (verify and pay is typically orange)
    if (!verifyPayBtn) {
      const allButtons = Array.from(document.querySelectorAll('button'));
      verifyPayBtn = allButtons.find(btn => {
        const styles = window.getComputedStyle(btn);
        const bgColor = styles.backgroundColor.toLowerCase();
        const text = btn.textContent.trim().toLowerCase();
        return (bgColor.includes('255') && bgColor.includes('153') && bgColor.includes('0')) || // orange rgb(255,153,0)
               bgColor.includes('ff9900') || // hex orange
               (text.includes('verify') || text.includes('pay'));
      });
    }

    if (verifyPayBtn) {
      // Check if button is visible and enabled
      const isVisible = verifyPayBtn.offsetParent !== null;
      const isEnabled = !verifyPayBtn.disabled && !verifyPayBtn.hasAttribute('aria-disabled');
      const styles = window.getComputedStyle(verifyPayBtn);
      const isNotHidden = styles.display !== 'none' && styles.visibility !== 'hidden';
      
      if (isVisible && isEnabled && isNotHidden) {
        console.log('AWS Payment Automation: Found "Verify and pay" button, clicking...', verifyPayBtn);
        
        // Try multiple click methods for reliability
        try {
          // Method 1: Standard click
          verifyPayBtn.click();
        } catch (e) {
          console.log('Standard click failed, trying dispatchEvent...', e);
          // Method 2: Dispatch click event
          const clickEvent = new MouseEvent('click', {
            bubbles: true,
            cancelable: true,
            view: window
          });
          verifyPayBtn.dispatchEvent(clickEvent);
        }
        
        retryCount = 0;
        
        // After clicking, wait for modal to appear (Page 3)
        setTimeout(() => {
          detectPageAndExecute();
        }, 2000);
      } else {
        console.log('AWS Payment Automation: "Verify and pay" button found but not clickable. Visible:', isVisible, 'Enabled:', isEnabled, 'NotHidden:', isNotHidden);
        if (retryCount < MAX_RETRIES) {
          retryCount++;
          setTimeout(() => clickVerifyAndPayButton(), RETRY_DELAY);
        }
      }
    } else {
      console.log('AWS Payment Automation: "Verify and pay" button not found, retrying...');
      if (retryCount < MAX_RETRIES) {
        retryCount++;
        setTimeout(() => clickVerifyAndPayButton(), RETRY_DELAY);
      }
    }
  }

  // Step 3: Click "Proceed" button in modal dialog
  function clickProceedButton() {
    console.log('AWS Payment Automation: Step 3 - Looking for "Proceed" button in modal');
    
    // Wait a bit for modal to fully render
    setTimeout(() => {
      let proceedBtn = null;
      
      // Try to find all possible modals/dialogs with various selectors
      const modalSelectors = [
        '[role="dialog"]',
        '.awsui-modal',
        '.modal',
        '[class*="modal"]',
        '[class*="dialog"]',
        '[class*="Modal"]',
        '[class*="Dialog"]',
        'div[aria-modal="true"]'
      ];
      
      let modal = null;
      for (const selector of modalSelectors) {
        const modals = document.querySelectorAll(selector);
        for (const m of modals) {
          const styles = window.getComputedStyle(m);
          const isVisible = m.offsetParent !== null && 
                          styles.display !== 'none' && 
                          styles.visibility !== 'hidden' &&
                          styles.opacity !== '0';
          if (isVisible) {
            // Check if modal contains text about "bank's website" or "proceed"
            const modalText = m.textContent.toLowerCase();
            if (modalText.includes('proceed') || modalText.includes("bank's website") || modalText.includes('bank website')) {
              modal = m;
              console.log('AWS Payment Automation: Found modal with proceed text:', selector);
              break;
            }
          }
        }
        if (modal) break;
      }
      
      // If no modal found by text, try finding any visible modal
      if (!modal) {
        for (const selector of modalSelectors) {
          const modals = document.querySelectorAll(selector);
          for (const m of modals) {
            const styles = window.getComputedStyle(m);
            const isVisible = m.offsetParent !== null && 
                            styles.display !== 'none' && 
                            styles.visibility !== 'hidden';
            if (isVisible) {
              modal = m;
              console.log('AWS Payment Automation: Found visible modal:', selector);
              break;
            }
          }
          if (modal) break;
        }
      }
      
      console.log('AWS Payment Automation: Modal found:', modal);
      
      // Search for proceed button with multiple strategies
      if (modal) {
        // Strategy 1: Find all buttons in modal and look for "Proceed" text
        const modalButtons = Array.from(modal.querySelectorAll('button, a, [role="button"], [class*="button"]'));
        console.log('AWS Payment Automation: Found', modalButtons.length, 'buttons in modal');
        
        // Strategy 1a: Exact text match
        proceedBtn = modalButtons.find(btn => {
          const text = btn.textContent.trim().toLowerCase();
          return text === 'proceed';
        });
        
        // Strategy 1b: Text contains "proceed"
        if (!proceedBtn) {
          proceedBtn = modalButtons.find(btn => {
            const text = btn.textContent.trim().toLowerCase();
            const ariaLabel = btn.getAttribute('aria-label')?.toLowerCase() || '';
            return text.includes('proceed') || ariaLabel.includes('proceed');
          });
        }
        
        // Strategy 2: Find orange button (Proceed is typically orange)
        if (!proceedBtn) {
          proceedBtn = modalButtons.find(btn => {
            const styles = window.getComputedStyle(btn);
            const bgColor = styles.backgroundColor.toLowerCase();
            const color = styles.color.toLowerCase();
            // Check for orange background or orange text color
            return (bgColor.includes('255') && bgColor.includes('153') && bgColor.includes('0')) || // rgb orange
                   bgColor.includes('ff9900') || // hex orange
                   bgColor.includes('rgb(255, 153, 0)') ||
                   bgColor.includes('rgb(255,153,0)') ||
                   (color === '#ffffff' || color === 'white' || color === 'rgb(255, 255, 255)'); // white text on orange button
          });
        }
        
        // Strategy 3: Find button after "Return to your previous page" button
        if (!proceedBtn) {
          const returnButton = modalButtons.find(btn => {
            const text = btn.textContent.trim().toLowerCase();
            return text.includes('return') || text.includes('previous');
          });
          if (returnButton) {
            // Find the next button sibling or next in array
            const returnIndex = modalButtons.indexOf(returnButton);
            if (returnIndex >= 0 && returnIndex < modalButtons.length - 1) {
              proceedBtn = modalButtons[returnIndex + 1];
              console.log('AWS Payment Automation: Found button after Return button');
            }
          }
        }
        
        // Strategy 4: Last button in modal (Proceed is often the last action button)
        if (!proceedBtn && modalButtons.length > 0) {
          const lastBtn = modalButtons[modalButtons.length - 1];
          const text = lastBtn.textContent.trim().toLowerCase();
          if (text.includes('proceed') || text.length > 0) {
            proceedBtn = lastBtn;
            console.log('AWS Payment Automation: Using last button in modal');
          }
        }
      }
      
      // Strategy 5: Search entire document if not found in modal
      if (!proceedBtn) {
        console.log('AWS Payment Automation: Button not found in modal, searching entire document...');
        const allButtons = Array.from(document.querySelectorAll('button, a, [role="button"]'));
        proceedBtn = allButtons.find(btn => {
          const text = btn.textContent.trim().toLowerCase();
          const ariaLabel = btn.getAttribute('aria-label')?.toLowerCase() || '';
          return text === 'proceed' || 
                 text.includes('proceed to your bank') ||
                 ariaLabel.includes('proceed');
        });
      }

      if (proceedBtn) {
        console.log('AWS Payment Automation: Proceed button element:', proceedBtn);
        console.log('AWS Payment Automation: Button text:', proceedBtn.textContent.trim());
        console.log('AWS Payment Automation: Button classes:', proceedBtn.className);
        console.log('AWS Payment Automation: Button computed styles:', window.getComputedStyle(proceedBtn).backgroundColor);
        
        // Check if button is visible and enabled
        const isVisible = proceedBtn.offsetParent !== null;
        const isEnabled = !proceedBtn.disabled && 
                         !proceedBtn.hasAttribute('aria-disabled') &&
                         proceedBtn.getAttribute('aria-disabled') !== 'true';
        const styles = window.getComputedStyle(proceedBtn);
        const isNotHidden = styles.display !== 'none' && 
                           styles.visibility !== 'hidden' &&
                           styles.opacity !== '0';
        const isClickable = !proceedBtn.hasAttribute('disabled') &&
                           proceedBtn.onclick !== null || 
                           proceedBtn.getAttribute('onclick') !== null ||
                           proceedBtn.addEventListener !== undefined;
        
        console.log('AWS Payment Automation: Button status - Visible:', isVisible, 'Enabled:', isEnabled, 'NotHidden:', isNotHidden, 'Clickable:', isClickable);
        
        if (isVisible && isEnabled && isNotHidden) {
          console.log('AWS Payment Automation: Attempting to click "Proceed" button...');
          
          // Try multiple click methods for reliability
          try {
            // Method 1: Focus first, then click
            proceedBtn.focus();
            proceedBtn.click();
            console.log('AWS Payment Automation: Standard click executed');
          } catch (e) {
            console.log('AWS Payment Automation: Standard click failed, trying dispatchEvent...', e);
            // Method 2: Dispatch mouse events
            proceedBtn.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
            proceedBtn.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true }));
            const clickEvent = new MouseEvent('click', {
              bubbles: true,
              cancelable: true,
              view: window,
              button: 0
            });
            proceedBtn.dispatchEvent(clickEvent);
          }
          
          retryCount = 0;
          
          // After clicking proceed, wait for OTP page or redirect
          setTimeout(() => {
            waitForRedirect();
          }, 2000);
        } else {
          console.log('AWS Payment Automation: "Proceed" button found but not clickable. Status:', {
            isVisible, isEnabled, isNotHidden, isClickable
          });
          if (retryCount < MAX_RETRIES) {
            retryCount++;
            setTimeout(() => clickProceedButton(), RETRY_DELAY);
          }
        }
      } else {
        console.log('AWS Payment Automation: "Proceed" button not found');
        // Also try to detect if modal is visible but button might be loading
        if (modal && retryCount < MAX_RETRIES) {
          console.log('AWS Payment Automation: Modal found but button not found, retrying...');
          retryCount++;
          setTimeout(() => clickProceedButton(), RETRY_DELAY);
        }
      }
    }, 1500); // Wait for modal to fully render
  }

  // Wait for redirect back to AWS page after OTP submission
  function waitForRedirect() {
    console.log('AWS Payment Automation: Waiting for redirect back to AWS...');
    
    const checkInterval = setInterval(() => {
      const url = window.location.href;
      
      // If we're back on AWS console
      if (url.includes('console.aws.amazon.com') && url.includes('/billing/')) {
        clearInterval(checkInterval);
        console.log('AWS Payment Automation: Redirected back to AWS, restarting automation...');
        
        // Reset retry count and restart from step 1
        retryCount = 0;
        setTimeout(() => {
          detectPageAndExecute();
        }, 2000);
      }
    }, 1000);

    // Stop checking after 5 minutes
    setTimeout(() => {
      clearInterval(checkInterval);
    }, 300000);
  }

  // Watch for URL changes (for SPA navigation)
  let lastUrl = window.location.href;
  const urlObserver = new MutationObserver(() => {
    const currentUrl = window.location.href;
    if (currentUrl !== lastUrl) {
      lastUrl = currentUrl;
      if (automationActive) {
        console.log('AWS Payment Automation: URL changed, re-detecting page...');
        setTimeout(() => {
          detectPageAndExecute();
        }, 1000);
      }
    }
  });

  // Also use popstate for hash changes
  window.addEventListener('popstate', () => {
    if (automationActive) {
      setTimeout(() => {
        detectPageAndExecute();
      }, 1000);
    }
  });

  // Observe body for changes (AWS uses dynamic content)
  if (document.body) {
    urlObserver.observe(document.body, {
      childList: true,
      subtree: true
    });
  }

  // Additional observer specifically for button additions (handles dynamic modals)
  const buttonObserver = new MutationObserver((mutations) => {
    if (!automationActive) return;
    
    let shouldRecheck = false;
    mutations.forEach((mutation) => {
      mutation.addedNodes.forEach((node) => {
        if (node.nodeType === 1) { // Element node
          // Check if a modal or dialog was added
          if (node.matches && (
            node.matches('[role="dialog"]') ||
            node.matches('.awsui-modal') ||
            node.matches('.modal') ||
            node.querySelector?.('[role="dialog"]') ||
            node.querySelector?.('.awsui-modal')
          )) {
            shouldRecheck = true;
          }
          
          // Check if relevant buttons were added
          if (node.matches && (
            node.matches('button[data-testid="submit-payment-button"]') ||
            node.matches('button[data-testid*="proceed"]') ||
            node.querySelector?.('button[data-testid="submit-payment-button"]') ||
            node.querySelector?.('button[data-testid*="proceed"]')
          )) {
            shouldRecheck = true;
          }
        }
      });
    });
    
    if (shouldRecheck) {
      setTimeout(() => {
        detectPageAndExecute();
      }, 500);
    }
  });

  // Start observing for button/modal additions
  if (document.body) {
    buttonObserver.observe(document.body, {
      childList: true,
      subtree: true
    });
  }

  // Periodic check as backup (every 3 seconds when automation is active)
  let periodicCheckInterval = null;
  const startPeriodicCheck = () => {
    if (periodicCheckInterval) clearInterval(periodicCheckInterval);
    periodicCheckInterval = setInterval(() => {
      if (automationActive) {
        detectPageAndExecute();
      } else {
        clearInterval(periodicCheckInterval);
        periodicCheckInterval = null;
      }
    }, 3000);
  };

  // Start periodic check when automation is active
  if (automationActive) {
    startPeriodicCheck();
  }

  // Listen for automation state changes to start/stop periodic check
  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName === 'local' && changes.automationEnabled) {
      automationActive = changes.automationEnabled.newValue;
      if (automationActive) {
        startPeriodicCheck();
        startAutomation();
      } else {
        if (periodicCheckInterval) {
          clearInterval(periodicCheckInterval);
          periodicCheckInterval = null;
        }
      }
    }
  });

  // Initial execution
  if (automationActive) {
    startAutomation();
    startPeriodicCheck();
  }

  console.log('AWS Payment Automation: Content script loaded');
})();

