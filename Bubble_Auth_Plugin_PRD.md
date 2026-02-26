# Product Requirements Document (PRD)
## Bubble Authentication Plugin with External Database Support

**Version:** 1.0  
**Date:** February 26, 2026  
**Status:** Design Phase  

---

## 1. Executive Summary

This document defines a lightweight, security-first authentication plugin for Bubble.io that enables developers to integrate external databases (Supabase, Xano, custom APIs) without the complexity of managing sessions, tokens, and user state. The plugin handles JWT-based authentication securely while keeping scope minimal—developers retain full control over their API contracts and user data management.

**Core Philosophy:** Plugin manages security. Developer manages data.

---

## 2. Problem Statement

### Current Pain Points

1. **External DB Authentication is Complex**: Developers using external databases must manually handle:
   - Token storage and retrieval
   - Session state management
   - Token expiry and refresh logic
   - Logout cleanup
   - "Remember me" persistence

2. **Security Gaps**: Without standardized handling:
   - Tokens stored in insecure locations (plain localStorage)
   - No token rotation or refresh strategy
   - Vulnerable to XSS attacks
   - No protection against token theft

3. **Slow Logout on Bubble**: Logout takes 60-70ms, causing:
   - Brief page flickers showing private content
   - Poor UX on protected pages
   - Data leaks before redirect completes

4. **No Flexible Authentication**: Current Bubble auth is tightly coupled to Bubble's database

---

## 3. Solution Overview

A lightweight **Authentication State Manager** plugin that:
- Handles JWT storage securely
- Provides simple API-agnostic actions for signup/login/logout
- Exposes user session state for developers to use in their workflows
- Supports "remember me" with configurable duration
- Manages token lifecycle without making API calls beyond signup/login
- Offers developers full flexibility in how they structure their auth backend

**NOT in scope:**
- Password hashing
- User data management
- Private page enforcement
- Logout endpoint calls
- Token refresh calls
- OAuth/social login (Phase 2)

---

## 4. Core Features & Requirements

### 4.1 Actions

#### 4.1.1 Sign Up

**Purpose**: Create a new user account via external API

**Inputs:**
- `API Endpoint` (text): Full URL to signup endpoint (e.g., `https://api.example.com/auth/signup`)
- `HTTP Method` (dropdown): POST / PUT (default: POST)
- `Request Body` (JSON): Custom JSON payload. Developer defines structure.
  - Example: `{ "email": "user@example.com", "password": "xxx", "name": "John" }`
- `Headers` (JSON, optional): Custom headers
  - Example: `{ "x-api-key": "secret", "content-type": "application/json" }`

**Outputs:**
- `Success` (boolean): True if signup succeeded
- `Auth Token` (text): JWT token from response
- `Response Data` (object): Full JSON response from backend
- `Error Message` (text): User-friendly error if signup fails
- `Error Code` (number): HTTP status code (400, 401, 500, etc.)

**Triggers:**
- Event: "User signed up" (fires on successful signup)

**Logic:**
```
1. Validate inputs (endpoint URL, request body is valid JSON)
2. Make POST/PUT request to endpoint with body + headers
3. Parse response JSON
4. If HTTP 200-299:
   - Extract JWT from response (developer specifies field path)
   - Store JWT securely
   - Emit "User signed up" event
   - Return success + token + full response
5. If HTTP 4xx-5xx:
   - Emit error event
   - Return error message + error code
6. If network error:
   - Return generic error: "Network request failed"
```

---

#### 4.1.2 Log In

**Purpose**: Authenticate existing user and establish session

**Inputs:**
- `API Endpoint` (text): Full URL to login endpoint
- `HTTP Method` (dropdown): POST / PUT (default: POST)
- `Request Body` (JSON): Custom JSON payload
  - Example: `{ "email": "user@example.com", "password": "xxx" }`
- `Headers` (JSON, optional): Custom headers
- `Remember Me` (boolean, optional, default: false): If true, session persists for 30 days

**Outputs:**
- `Success` (boolean): True if login succeeded
- `Auth Token` (text): JWT token
- `Response Data` (object): Full JSON response from backend
- `Error Message` (text): Error message if login fails
- `Error Code` (number): HTTP status code

**Triggers:**
- Event: "User logged in" (fires on successful login)

**Logic:**
```
1. Validate inputs
2. Make HTTP request to endpoint with body + headers
3. Parse response
4. If HTTP 200-299:
   - Extract JWT from response
   - If "Remember Me" = true:
     - Store JWT in localStorage (no expiry)
     - Set flag: isRemembered = true
   - Else:
     - Store JWT in memory (cleared on refresh)
     - Set loginTimestamp = current time
   - Store in plugin state
   - Emit "User logged in" event
   - Return success + token + response
5. If error:
   - Return error message + code
```

**Security Note**: Regular login tokens stored in memory only. "Remember me" tokens stored in localStorage. See Section 5 for details.

---

#### 4.1.3 Log Out

**Purpose**: Clear user session and authentication state

**Inputs:**
- None (developer calls this action manually)

**Outputs:**
- `Success` (boolean): Always true if action completes

**Triggers:**
- Event: "User logged out" (fires on logout)

**Logic:**
```
1. Clear JWT from storage (localStorage + memory)
2. Clear user session state
3. Clear remember-me flag
4. Emit "User logged out" event
5. Return success
```

**Important:** Plugin does NOT call a backend logout endpoint. Developer must handle that separately if needed (recommended best practice: silent logout on backend).

---

#### 4.1.4 Fetch Current User

**Purpose**: Retrieve fresh user profile data from backend

**Inputs:**
- `API Endpoint` (text): Full URL to user profile endpoint (e.g., `/api/users/me`)
- `Headers` (JSON, optional): Custom headers (will auto-include auth token)
- `Token Field Name` (text, optional, default: "Authorization"): Header name for JWT
- `Token Prefix` (text, optional, default: "Bearer"): Prefix before JWT (e.g., "Bearer {token}")

**Outputs:**
- `Success` (boolean): True if request succeeded
- `User Data` (object): User profile from response
- `Error Message` (text): Error if fetch fails
- `Error Code` (number): HTTP status code

**Triggers:**
- None (developer calls this action manually, typically on page load)

**Logic:**
```
1. If no active auth token:
   - Return error: "User not authenticated"
2. Get JWT from storage
3. Build Authorization header: "{prefix} {token}"
   - Example: "Bearer eyJhbGciOiJIUzI1NiIs..."
4. Make GET request to endpoint with header + custom headers
5. Parse response
6. If HTTP 200:
   - Return success + user data
7. If HTTP 401:
   - Token likely expired/invalid
   - Clear auth state
   - Emit "User logged out"
   - Return error: "Session expired"
8. If other error:
   - Return error message + code
```

---

### 4.2 Events

| Event | When Triggered | Payload |
|-------|---|---|
| `User signed up` | Successful signup action | `{ token, responseData }` |
| `User logged in` | Successful login action | `{ token, responseData, rememberMe }` |
| `User logged out` | Logout action OR session cleared | `{ }` |

---

### 4.3 Exposed State (Read-Only)

Developers reference these in workflows and conditions:

| State | Type | Description |
|-------|------|---|
| `Is User Logged In` | boolean | True if valid JWT exists in storage |
| `Auth Token` | text | Current JWT token (empty if not logged in) |
| `Is Remembered` | boolean | True if session is "remember me" |
| `Last Error Message` | text | Most recent error message from any action |
| `Last Error Code` | number | Most recent HTTP error code |
| `Session Valid Until` | timestamp | When session expires (null if no expiry) |

---

## 5. Security Architecture

### 5.1 Token Storage Strategy

**Goal**: Balance security with usability. No perfect solution exists; we optimize for XSS resistance.

#### Regular Login (24-hour session)
```
Storage Location: Browser Memory (JavaScript variable)
Lifetime: Until page refresh or logout
Why: Most secure. Cleared on refresh. Vulnerable to XSS only if page is open.
Risk: User loses session on page refresh (acceptable tradeoff)
```

#### Remember Me Login (30-day session)
```
Storage Location: localStorage
Lifetime: 30 days (or until logout)
Why: Persists across refreshes, but on same origin (HTTPS origin protected)
Risk: Persistent XSS could steal token. Mitigation: CSP headers + input validation
Mitigation: Use Content-Security-Policy headers to prevent inline scripts
```

**Why not cookies?**
- Bubble plugin API may not support httpOnly cookies
- localStorage simpler for developers to debug

**Why not sessionStorage?**
- Lost on browser close (bad for "remember me")

### 5.2 XSS Prevention

Plugin does NOT prevent XSS—that's backend + Bubble's responsibility. However:

**For Plugin to be Safe:**
1. Plugin does NOT execute response data as code
2. Plugin does NOT eval() or innerHTML anything
3. All user input validated before API calls
4. Developer responsibility: Enable CSP headers on their domain
   ```
   Content-Security-Policy: default-src 'self'; script-src 'self'
   ```

**For Developer to be Safe:**
1. Use Bubble's built-in XSS protection (automatic)
2. Validate all API responses server-side before storing
3. Never store sensitive data in localStorage except JWT
4. Rotate JWTs if XSS suspected

### 5.3 CSRF Protection

**Not handled by plugin** (stateless JWT design is inherently CSRF-safe).

Plugin uses:
- Same-origin requests only (HTTPS enforced)
- No cookie-based sessions
- JWTs validated by backend (backend responsibility)

### 5.4 Token Expiry & Validation

**Client-side checks:**
```javascript
// Plugin checks expiry before using token
if (JWT_expiry_time < current_time) {
  clearSession();
  emit("User logged out");
}
```

**Backend responsibility:**
- Validate JWT signature
- Check expiry server-side
- Return 401 if invalid

**Refresh token handling:**
- NOT handled by plugin
- Developer manages refresh token endpoint
- Recommended: Use refresh tokens with httpOnly cookies on backend

### 5.5 Password Security

**NOT handled by plugin:**
- Plugin transmits credentials in request body over HTTPS only
- Backend handles hashing, salting, validation
- Recommend: bcrypt, Argon2, or PBKDF2 on backend

**Plugin ensures:**
- HTTPS enforced (plugin validates endpoint is https://)
- No logging of passwords
- No caching of credentials

### 5.6 Session Hijacking Mitigation

| Attack | Mitigation |
|--------|-----------|
| Token theft via XSS | CSP headers + httpOnly cookies on refresh tokens (backend) |
| Man-in-the-middle | HTTPS required for all endpoints |
| Token replay | JWT signature validation (backend) |
| Session fixation | New JWT issued per login (backend) |
| Token reuse | Implement token rotation (backend + developer) |

---

## 6. API Contract Specification

### 6.1 Signup Request Format

**What Plugin Sends:**
```json
POST https://api.example.com/auth/signup
Content-Type: application/json
{developer-specified body}
```

**Developer defines the request body completely.** Example:
```json
{
  "email": "user@example.com",
  "password": "secure_password",
  "name": "John Doe",
  "metadata": { "source": "mobile_app" }
}
```

### 6.2 Signup Response Format

**What Backend Must Return (200-299):**
```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": "user_123",
    "email": "user@example.com",
    "name": "John Doe"
  },
  "expires_in": 3600
}
```

**Plugin extracts:**
- `access_token` → stores as JWT
- Full response → returned to developer

**On Error (4xx-5xx):**
```json
{
  "error": "invalid_email",
  "message": "Email already exists"
}
```

**Plugin returns:**
- HTTP status code
- Error message (developer's choice which field to use)

### 6.3 Login Request Format

**What Plugin Sends:**
```json
POST https://api.example.com/auth/login
Content-Type: application/json
{developer-specified body}
```

Example:
```json
{
  "email": "user@example.com",
  "password": "password123"
}
```

### 6.4 Login Response Format

**Same as Signup Response** (see 6.2)

### 6.5 User Profile (/me) Request Format

**What Plugin Sends:**
```
GET https://api.example.com/api/users/me
Authorization: Bearer {access_token}
```

**Response (200):**
```json
{
  "id": "user_123",
  "email": "user@example.com",
  "name": "John Doe",
  "profile_picture": "https://...",
  "role": "user"
}
```

---

## 7. Configuration & Setup

### 7.1 Developer Workflow in Bubble

**Step 1: Add Plugin to Bubble App**
- Search "Bubble Auth Manager" in plugin marketplace
- Install and enable

**Step 2: Configure Actions in Workflows**

Example signup workflow:
```
Trigger: Button "Sign Up" clicked
→ Sign Up (Bubble Auth Manager)
  - Endpoint: "https://api.example.com/auth/signup"
  - Method: POST
  - Body: {
      "email": Input_Email.value,
      "password": Input_Password.value,
      "name": Input_Name.value
    }
  - Headers: { "x-api-key": "my-secret-key" }
→ If result is success:
  - Show "Welcome!" message
  - Navigate to Dashboard page
→ Else:
  - Show error: Bubble Auth Manager.Last Error Message
```

Example login workflow:
```
Trigger: Button "Log In" clicked
→ Log In (Bubble Auth Manager)
  - Endpoint: "https://api.example.com/auth/login"
  - Method: POST
  - Body: {
      "email": Input_Email.value,
      "password": Input_Password.value
    }
  - Remember Me: Checkbox_RememberMe.value
→ If success:
  - Navigate to Dashboard
→ Else:
  - Show: Bubble Auth Manager.Last Error Message
```

Example protect page:
```
On Page Load:
→ If Bubble Auth Manager.Is User Logged In = false:
  - Navigate to Login Page
→ Else:
  - Fetch Current User (Bubble Auth Manager)
    - Endpoint: "https://api.example.com/api/users/me"
  - If success:
    - Bind Bubble Auth Manager.Response Data to Page
  - Else:
    - Show error message
```

---

## 8. Error Handling

### 8.1 Error Categories

| Category | Example | Plugin Response |
|----------|---------|---|
| Network Error | Server unreachable | `Last Error Message: "Network request failed"` |
| Validation Error | Invalid JSON body | `Last Error Code: 400, Message: {backend response}` |
| Auth Error | Wrong password | `Last Error Code: 401, Message: {backend response}` |
| Server Error | Database down | `Last Error Code: 500, Message: {backend response}` |

### 8.2 Error Handling Logic

```javascript
try {
  // Make API request
  const response = await fetch(endpoint, {
    method: method,
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify(requestBody)
  });

  const data = await response.json();

  if (response.ok) {
    // Success: Extract JWT and return
    return {
      success: true,
      token: data.access_token,
      responseData: data,
      error: null
    };
  } else {
    // Error: Return error details
    return {
      success: false,
      token: null,
      lastErrorCode: response.status,
      lastErrorMessage: data.error || data.message || "Unknown error"
    };
  }
} catch (error) {
  // Network or parsing error
  return {
    success: false,
    token: null,
    lastErrorCode: 0,
    lastErrorMessage: "Network request failed"
  };
}
```

---

## 9. Implementation Details

### 9.1 Plugin Architecture

```
┌─────────────────────────────────────────────┐
│  Bubble App (Developer)                     │
│  - Workflows, UI, API calls                 │
└──────────────┬──────────────────────────────┘
               │
        Plugin Actions
        - Sign Up
        - Log In
        - Log Out
        - Fetch Current User
               │
┌──────────────▼──────────────────────────────┐
│  Plugin State Manager                       │
│  - Token storage (memory + localStorage)    │
│  - Expiry validation                        │
│  - Session state (isLoggedIn, etc.)         │
└──────────────┬──────────────────────────────┘
               │
        HTTPS API Calls
               │
┌──────────────▼──────────────────────────────┐
│  Developer's External API                   │
│  (Supabase, Xano, custom, etc.)             │
└─────────────────────────────────────────────┘
```

### 9.2 State Management

**In-Memory Storage (Regular Login):**
```javascript
let sessionState = {
  token: null,
  loginTime: null,
  isRemembered: false,
  isLoggedIn: false
};
```

**localStorage (Remember Me):**
```javascript
localStorage.setItem("authToken", {token, timestamp, isRemembered})
localStorage.removeItem("authToken")  // on logout
```

### 9.3 Token Expiry Check (on Page Load)

```javascript
onPageLoad() {
  const stored = localStorage.getItem("authToken");
  if (stored) {
    const decoded = decodeJWT(stored.token);
    const expiryTime = decoded.exp * 1000;
    const now = Date.now();
    
    if (expiryTime < now) {
      // Token expired
      clearSession();
      emit("User logged out");
    } else {
      // Token valid
      setIsLoggedIn(true);
      setToken(stored.token);
    }
  }
}
```

---

## 10. Testing Strategy

### 10.1 Unit Tests

- JWT parsing and expiry validation
- Token storage/retrieval
- Error response handling
- Event emission

### 10.2 Integration Tests

- Full signup flow with mock backend
- Full login flow
- Logout clears state
- Remember me persists across page reload
- Token expiry triggers auto-logout

### 10.3 Security Tests

- XSS payload in response doesn't execute
- HTTPS enforced (reject http:// endpoints)
- Passwords not logged
- Tokens not visible in network requests (they're in body, not URL)
- localStorage used only for remember-me (not sensitive data)

### 10.4 User Acceptance Tests

- Signup → login works end-to-end
- Remember me persists session
- Logout clears session
- Private page protection works
- Error messages are helpful

---

## 11. Roadmap (Future Phases)

### Phase 1 (Current)
- Basic auth: signup, login, logout
- JWT-based sessions
- Remember me
- Fetch current user

### Phase 2
- OAuth 2.0: Google, GitHub login
- Multi-factor authentication (MFA) hooks
- Refresh token handling
- Custom claim validation

### Phase 3
- Biometric auth (fingerprint, face recognition)
- Session management (multiple devices)
- Analytics: login/logout events
- Role-based access control (RBAC) helpers

---

## 12. Acceptance Criteria

### Functional
- [ ] Sign up action creates account via API
- [ ] Log in action authenticates and stores JWT
- [ ] Log out action clears session
- [ ] Remember me persists session for 30 days
- [ ] Fetch current user retrieves profile data
- [ ] Events fire on signup/login/logout
- [ ] Error messages are clear and actionable

### Security
- [ ] HTTPS enforced for all endpoints
- [ ] JWT stored securely (memory for regular, localStorage for remember-me)
- [ ] Passwords not logged or cached
- [ ] Tokens not exposed in URLs
- [ ] XSS-resistant (no eval, no innerHTML)
- [ ] Token expiry validated on page load

### Performance
- [ ] Actions complete in < 2 seconds (including API call)
- [ ] No noticeable lag on page load (token validation)
- [ ] Memory footprint < 100KB

### Developer Experience
- [ ] Actions easy to configure in Bubble UI
- [ ] Clear documentation with examples
- [ ] Error messages guide developers
- [ ] Works with any backend API (Supabase, Xano, custom)

---

## 13. Open Questions & Decisions

1. **Token field name flexibility**: Should plugin auto-detect `access_token`, `token`, `jwt` fields? Or require explicit mapping?
   - Decision: Support common naming conventions (access_token, token, jwt) with fallback to explicit mapping

2. **Response data validation**: Should plugin validate response structure?
   - Decision: Minimal validation. Return whatever backend sends. Developer handles in workflows.

3. **HTTPS enforcement**: Reject all http:// endpoints?
   - Decision: Yes, with exception for localhost (development only)

4. **Refresh token support**: Should plugin handle automatic token refresh?
   - Decision: Phase 2. For now, developer handles refresh via separate action.

5. **Custom token headers**: Support "X-Token" or "x-api-key" instead of "Authorization"?
   - Decision: Support via "Token Field Name" input

---

## 14. Success Metrics

- **Adoption**: 1000+ developers using plugin within 6 months
- **Satisfaction**: 4.5+ star rating on Bubble marketplace
- **Security**: Zero reported auth breaches in plugin users
- **Support**: < 5 security-related support tickets per month
- **Performance**: 99%+ uptime (plugin handles 10M+ auth requests/month)

---

## Appendix A: Example API Contracts

### Supabase Auth
```javascript
// Signup
POST https://project.supabase.co/auth/v1/signup
{
  "email": "user@example.com",
  "password": "password"
}

// Response
{
  "user": { "id": "...", "email": "..." },
  "session": {
    "access_token": "eyJ...",
    "token_type": "bearer",
    "expires_in": 3600,
    "expires_at": 1234567890
  }
}
```

### Xano Backend
```javascript
// Signup
POST https://your-xano-app.com/api/v1/auth/signup
{
  "email": "user@example.com",
  "password": "password"
}

// Response
{
  "access_token": "token...",
  "user_id": "123",
  "email": "user@example.com"
}
```

### Custom API
```javascript
// Login
POST https://api.example.com/auth/login
{
  "username": "john",
  "password": "secret"
}

// Response
{
  "token": "jwt...",
  "user": {
    "id": 1,
    "name": "John",
    "role": "admin"
  }
}
```

---

## Appendix B: Security Checklist for Developers Using Plugin

- [ ] Enable HTTPS for all endpoints
- [ ] Implement rate limiting on auth endpoints (prevent brute force)
- [ ] Hash passwords with bcrypt/Argon2
- [ ] Validate JWT signature server-side
- [ ] Implement CORS properly (only allow your domain)
- [ ] Use short-lived JWTs (1 hour) + refresh tokens
- [ ] Store refresh tokens in httpOnly cookies on backend
- [ ] Log auth events for audit trail
- [ ] Implement account lockout after failed attempts
- [ ] Send verification email on signup
- [ ] Implement password reset flow
- [ ] Use CSP headers to prevent XSS
- [ ] Sanitize all user inputs server-side
- [ ] Regularly update dependencies

---

**End of PRD**
