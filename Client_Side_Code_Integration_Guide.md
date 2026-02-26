# WHERE TO ADD CLIENT-SIDE CODE IN BUBBLE PLUGIN EDITOR

Guide for integrating encryption.js, storage.js, fingerprint.js, and api.js into your plugin.

---

## OVERVIEW

Based on your current setup, you have:
- ✅ **Actions Tab:** All 4 actions configured (Sign Up, Log In, Log Out, Fetch Current User)
- ⏳ **Next Step:** Add client-side JavaScript code to handle the logic

---

## 3 PLACES TO ADD CODE IN BUBBLE PLUGIN EDITOR

### Option 1: SHARED TAB (Recommended for Libraries & Global Code)

**Best for:** Encryption libraries, utility functions used by multiple actions

**Location:** 
1. Go to **Shared** tab
2. Scroll down to **"Shared HTML header"**
3. Add `<script>` tags for external libraries and global code

**What goes here:**
- External crypto libraries (TweetNaCl, libsodium)
- Global utility functions (encryption, fingerprinting, storage management)
- Helper functions used by multiple actions

**Example:**

```html
<!-- Shared HTML Header -->

<!-- External Crypto Libraries -->
<script src="https://cdn.jsdelivr.net/npm/tweetnacl@1.0.3/nacl.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/tweetnacl-util@0.15.1/nacl-util.min.js"></script>

<!-- Global Utility Functions -->
<script>
// ============================================
// GLOBAL STORAGE MANAGER
// ============================================

const BubbleAuthStorage = {
  // Memory storage for regular login (24h)
  memory: {
    token: null,
    userData: null,
    expiryTime: null,
    rememberMe: false
  },

  // Initialize storage on page load
  init() {
    this.restoreFromLocalStorage();
    console.log('BubbleAuthStorage initialized');
  },

  // Store token in memory (24h session)
  setMemoryToken(token, userData, rememberMe = false) {
    this.memory.token = token;
    this.memory.userData = userData;
    this.memory.expiryTime = Date.now() + (24 * 60 * 60 * 1000);
    this.memory.rememberMe = rememberMe;
    
    if (rememberMe) {
      this.encryptAndStoreInLocalStorage(token);
    }
  },

  // Get token from memory
  getMemoryToken() {
    if (!this.memory.token) return null;
    
    // Check expiry
    if (this.memory.expiryTime && Date.now() > this.memory.expiryTime) {
      this.clearMemory();
      return null;
    }
    
    return this.memory.token;
  },

  // Get user data
  getUserData() {
    return this.memory.userData;
  },

  // Clear memory
  clearMemory() {
    this.memory = {
      token: null,
      userData: null,
      expiryTime: null,
      rememberMe: false
    };
  },

  // Encrypt and store in localStorage
  async encryptAndStoreInLocalStorage(token) {
    const fingerprint = await this.generateDeviceFingerprint();
    const encrypted = await this.encryptToken(token, fingerprint);
    localStorage.setItem('bubbleAuthEncrypted', JSON.stringify(encrypted));
  },

  // Restore from localStorage
  async restoreFromLocalStorage() {
    const stored = localStorage.getItem('bubbleAuthEncrypted');
    if (!stored) return;

    const fingerprint = await this.generateDeviceFingerprint();
    const encrypted = JSON.parse(stored);

    // Verify fingerprint matches
    if (encrypted.fingerprint !== fingerprint) {
      console.warn('Device fingerprint mismatch - clearing session');
      localStorage.removeItem('bubbleAuthEncrypted');
      return;
    }

    const token = await this.decryptToken(encrypted, fingerprint);
    if (token) {
      this.memory.token = token;
      this.memory.rememberMe = true;
    }
  },

  // Generate device fingerprint
  async generateDeviceFingerprint() {
    const fingerprint = {
      userAgent: navigator.userAgent,
      screenResolution: `${screen.width}x${screen.height}`,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      language: navigator.language
    };

    return await this.hashData(JSON.stringify(fingerprint));
  },

  // Hash data with SHA-256
  async hashData(data) {
    const encoder = new TextEncoder();
    const hashBuffer = await crypto.subtle.digest('SHA-256', encoder.encode(data));
    return btoa(String.fromCharCode(...new Uint8Array(hashBuffer)));
  },

  // Encrypt token with AES-256-GCM
  async encryptToken(token, fingerprint) {
    const salt = crypto.getRandomValues(new Uint8Array(32));
    const key = await this.deriveKey(fingerprint, salt);

    const iv = crypto.getRandomValues(new Uint8Array(12));
    const encoder = new TextEncoder();

    const encrypted = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv: iv },
      key,
      encoder.encode(token)
    );

    return {
      iv: btoa(String.fromCharCode(...iv)),
      salt: btoa(String.fromCharCode(...salt)),
      ciphertext: btoa(String.fromCharCode(...new Uint8Array(encrypted))),
      fingerprint: fingerprint
    };
  },

  // Decrypt token
  async decryptToken(encrypted, fingerprint) {
    if (encrypted.fingerprint !== fingerprint) {
      return null;
    }

    const salt = Uint8Array.from(atob(encrypted.salt), c => c.charCodeAt(0));
    const iv = Uint8Array.from(atob(encrypted.iv), c => c.charCodeAt(0));
    const ciphertext = Uint8Array.from(atob(encrypted.ciphertext), c => c.charCodeAt(0));

    const key = await this.deriveKey(fingerprint, salt);

    try {
      const decrypted = await crypto.subtle.decrypt(
        { name: 'AES-GCM', iv: iv },
        key,
        ciphertext
      );

      return new TextDecoder().decode(decrypted);
    } catch (err) {
      console.error('Decryption failed:', err);
      return null;
    }
  },

  // Derive encryption key
  async deriveKey(fingerprint, salt) {
    const encoder = new TextEncoder();
    const keyMaterial = await crypto.subtle.importKey(
      'raw',
      encoder.encode(fingerprint),
      { name: 'PBKDF2' },
      false,
      ['deriveBits', 'deriveKey']
    );

    return await crypto.subtle.deriveKey(
      {
        name: 'PBKDF2',
        salt: salt,
        iterations: 10000,
        hash: 'SHA-256'
      },
      keyMaterial,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
  },

  // Clear all storage
  clearAll() {
    this.clearMemory();
    localStorage.removeItem('bubbleAuthEncrypted');
  }
};

// Initialize on page load
document.addEventListener('DOMContentLoaded', () => {
  BubbleAuthStorage.init();
});
</script>
```

---

### Option 2: ACTION CODE (Inside Each Action)

**Best for:** Action-specific logic (API calls, error handling, event triggering)

**Location:**
1. Go to **Actions** tab
2. Click on each action (Sign Up, Log In, Log Out, Fetch Current User)
3. Find the **"run_action"** function
4. Add your code inside this function

**File Structure by Action:**

#### Sign Up Action
- Location: Actions → Sign Up → run_action function
- What goes here: API call logic, JWT storage, event triggering

```javascript
// ===== Sign Up Action (in Actions tab) =====

function(properties, context) {
  // Get input parameters
  const endpoint = properties.apiEndpoint;
  const method = properties.httpMethod;
  const body = properties.requestBody;
  const headers = properties.headers;
  const tokenFieldName = properties.tokenFieldName || 'access_token';
  const userFieldName = properties.userFieldName || 'user';

  // Build request
  const requestOptions = {
    method: method,
    headers: {
      'Content-Type': 'application/json',
      ...JSON.parse(headers || '{}')
    },
    body: body
  };

  // Make API call
  return fetch(endpoint, requestOptions)
    .then(response => {
      if (!response.ok) {
        return response.json().then(err => {
          throw new Error(err.error || 'Sign up failed');
        });
      }
      return response.json();
    })
    .then(data => {
      const token = data[tokenFieldName];
      const userData = data[userFieldName];

      // Store token
      BubbleAuthStorage.setMemoryToken(token, userData, false);

      // Trigger event
      context.triggerEvent('User Signed Up');

      // Return success
      return {
        success: true,
        token: token,
        userData: userData,
        errorMessage: '',
        errorCode: 0
      };
    })
    .catch(error => {
      return {
        success: false,
        token: '',
        userData: {},
        errorMessage: error.message,
        errorCode: 400
      };
    });
}
```

#### Log In Action
- Location: Actions → Log In → run_action function
- What goes here: API call, remember me handling, token storage

```javascript
// ===== Log In Action (in Actions tab) =====

function(properties, context) {
  // Get input parameters
  const endpoint = properties.apiEndpoint;
  const method = properties.httpMethod;
  const body = properties.requestBody;
  const headers = properties.headers;
  const rememberMe = properties.rememberMe || false;
  const tokenFieldName = properties.tokenFieldName || 'access_token';
  const userFieldName = properties.userFieldName || 'user';

  // Build request
  const requestOptions = {
    method: method,
    headers: {
      'Content-Type': 'application/json',
      ...JSON.parse(headers || '{}')
    },
    body: body
  };

  // Make API call
  return fetch(endpoint, requestOptions)
    .then(response => {
      if (!response.ok) {
        return response.json().then(err => {
          throw new Error(err.error || 'Login failed');
        });
      }
      return response.json();
    })
    .then(data => {
      const token = data[tokenFieldName];
      const userData = data[userFieldName];

      // Store token with remember me flag
      BubbleAuthStorage.setMemoryToken(token, userData, rememberMe);

      // Trigger event
      context.triggerEvent('User Logged In');

      // Return success
      return {
        success: true,
        token: token,
        userData: userData,
        errorMessage: '',
        errorCode: 0
      };
    })
    .catch(error => {
      return {
        success: false,
        token: '',
        userData: {},
        errorMessage: error.message,
        errorCode: 401
      };
    });
}
```

#### Log Out Action
- Location: Actions → Log Out → run_action function
- What goes here: Clear storage, trigger logout event

```javascript
// ===== Log Out Action (in Actions tab) =====

function(properties, context) {
  // Clear all storage
  BubbleAuthStorage.clearAll();

  // Trigger event
  context.triggerEvent('User Logged Out');

  // Return success
  return {
    success: true
  };
}
```

#### Fetch Current User Action
- Location: Actions → Fetch Current User → run_action function
- What goes here: Call /me endpoint, return user data

```javascript
// ===== Fetch Current User Action (in Actions tab) =====

function(properties, context) {
  // Get input parameters
  const endpoint = properties.apiEndpoint;
  const headers = properties.headers;
  const userFieldName = properties.userFieldName || 'user';

  // Get current token
  const token = BubbleAuthStorage.getMemoryToken();

  if (!token) {
    return {
      success: false,
      userData: {},
      errorMessage: 'No authentication token found',
      errorCode: 401
    };
  }

  // Build request with JWT
  const requestOptions = {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...JSON.parse(headers || '{}')
    }
  };

  // Make API call
  return fetch(endpoint, requestOptions)
    .then(response => {
      if (!response.ok) {
        throw new Error('Failed to fetch user');
      }
      return response.json();
    })
    .then(data => {
      const userData = data[userFieldName];

      // Update stored user data
      BubbleAuthStorage.memory.userData = userData;

      return {
        success: true,
        userData: userData,
        errorMessage: '',
        errorCode: 0
      };
    })
    .catch(error => {
      return {
        success: false,
        userData: {},
        errorMessage: error.message,
        errorCode: 500
      };
    });
}
```

---

### Option 3: ELEMENT EXPOSED STATES (For Dynamic Properties)

**Best for:** Exposing storage data as readable state properties

**Location:**
1. Go to **Elements** tab
2. Create an element or use existing element
3. In **"Exposed States"** section, add properties

**How to Expose State:**

Create a custom element that exposes state properties:

```javascript
// In your element's "Initialize" function or equivalent:

function(instance, properties) {
  // Expose state properties
  instance.data.isUserLoggedIn = false;
  instance.data.authToken = '';
  instance.data.rememberMeStatus = false;
  instance.data.lastErrorMessage = '';
  instance.data.lastErrorCode = 0;

  // Update state based on storage
  function updateState() {
    const token = BubbleAuthStorage.getMemoryToken();
    instance.data.isUserLoggedIn = !!token;
    instance.data.authToken = token || '';
    instance.data.rememberMeStatus = BubbleAuthStorage.memory.rememberMe || false;
  }

  updateState();

  // Watch for changes
  setInterval(updateState, 500);
}
```

---

## STEP-BY-STEP SETUP GUIDE

### Step 1: Add Code to Shared Tab

1. Click **Shared** tab
2. Scroll to **"Shared HTML header"**
3. Paste the global storage code (from Option 1 above)
4. Save

**Your Shared HTML Header should now contain:**
- TweetNaCl library imports
- BubbleAuthStorage global object
- All encryption/decryption functions
- Device fingerprinting functions

---

### Step 2: Add Code to Each Action

1. Click **Actions** tab
2. Click on **"Sign Up"** action
3. Find **run_action** function
4. Replace with code from Option 2 (Sign Up Action section)
5. Save

**Repeat for:**
- Log In action
- Log Out action
- Fetch Current User action

---

### Step 3: Create Element with Exposed States (Optional)

If you want developers to reference state properties like:
```
BubbleAuthPlugin.isUserLoggedIn
BubbleAuthPlugin.authToken
```

Then:

1. Click **Elements** tab
2. Create new element: `"BubbleAuthState"` (or name it something similar)
3. In element's initialize function, add the state exposure code
4. Add exposed states section for each property

---

## QUICK REFERENCE: WHERE EACH CODE GOES

```
SHARED TAB
├── External Libraries (TweetNaCl, etc.)
├── BubbleAuthStorage object
├── Encryption functions
├── Device fingerprinting
└── Storage management

ACTIONS TAB
├── Sign Up action → run_action function
│   └── API call + token storage + event trigger
├── Log In action → run_action function
│   └── API call + remember me + token storage
├── Log Out action → run_action function
│   └── Clear storage + event trigger
└── Fetch Current User → run_action function
    └── Call /me endpoint + update user data

ELEMENTS TAB (Optional)
└── BubbleAuthState element
    ├── Initialize: Create state object
    ├── Update state based on storage
    └── Expose 5 state properties
```

---

## VISUAL DIAGRAM

```
User clicks "Log In" button in Bubble app
        ↓
Workflow triggers "Log In" action
        ↓
Action's run_action function executes
        ↓
Uses fetch() to call backend API (from Shared code)
        ↓
Backend returns JWT + user data
        ↓
BubbleAuthStorage.setMemoryToken() stores it (Shared code)
        ↓
If rememberMe=true, encrypt to localStorage (Shared code)
        ↓
context.triggerEvent('User Logged In') fires
        ↓
Developer's workflow can now reference:
  - BubbleAuthPlugin.authToken
  - BubbleAuthPlugin.isUserLoggedIn
  - BubbleAuthPlugin.lastErrorMessage
```

---

## IMPORTANT: HOW CONTEXT OBJECT WORKS

In Bubble plugin actions, the `context` object gives you access to:

```javascript
// Trigger an event
context.triggerEvent('User Logged In');

// Get plugin properties
context.element.data.someProperty

// Update element state
context.element.setData({
  isUserLoggedIn: true,
  authToken: 'eyJhbGc...'
});

// Schedule function
context.scheduleFunctionCall('myFunction', 1000);
```

---

## TESTING YOUR CODE

After adding code to each section:

1. **Shared Tab Code:**
   - Open browser console (F12)
   - Type: `BubbleAuthStorage.init()`
   - Should see: "BubbleAuthStorage initialized"

2. **Action Code:**
   - In test Bubble app, add button
   - Trigger action, check response
   - Check browser console for logs

3. **State Properties:**
   - Add text element to page
   - Bind to: `[BubbleAuthPlugin.isUserLoggedIn]`
   - Should update dynamically

---

## SECURITY CHECKLIST

Before publishing:

- [ ] No tokens logged to console in production
- [ ] localStorage encrypted with AES-256-GCM
- [ ] Device fingerprint verified on page load
- [ ] All errors sanitized (no API details leaked)
- [ ] HTTPS enforced for all fetch() calls
- [ ] Memory storage cleared on logout
- [ ] localStorage cleared on logout
- [ ] All 4 actions have error handling
- [ ] All 5 state properties expose correctly
- [ ] Events fire at right times

---

**Document Version:** 1.0  
**Last Updated:** February 2026
