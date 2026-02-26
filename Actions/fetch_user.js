// ===== Fetch Current User Action (httpOnly Cookies) =====
// Calls the user profile endpoint. Browser auto-sends httpOnly cookie.
// Backend reads token from cookie, validates it, and returns user data.

function(properties, context) {
  var endpoint = properties.apiEndpoint;
  var headers = properties.headers;
  var userFieldName = properties.userFieldName || 'user';

  // Parse custom headers safely
  var customHeaders = {};
  if (headers) {
    try {
      customHeaders = JSON.parse(headers);
    } catch (e) {
      customHeaders = {};
    }
  }

  // Make authenticated request — cookie is auto-sent
  return BubbleAuthStorage.makeAuthenticatedRequest(endpoint, {
    method: 'GET',
    headers: customHeaders
  })
    .then(function (result) {
      if (!result.ok) {
        // If 401, session has expired — auto-logout already handled by makeAuthenticatedRequest
        if (result.status === 401) {
          context.triggerEvent('User Logged Out');
        }

        BubbleAuthStorage.setError(result.error, result.status);

        return {
          success: false,
          userData: {},
          errorMessage: result.error,
          errorCode: result.status
        };
      }

      // Extract user data from response
      var userData = result.data[userFieldName] || result.data;

      // Update stored user data
      BubbleAuthStorage.setUserData(userData);

      return {
        success: true,
        userData: userData,
        errorMessage: '',
        errorCode: 0
      };
    })
    .catch(function (error) {
      var msg = error.message || 'Failed to fetch user';
      BubbleAuthStorage.setError(msg, 500);

      return {
        success: false,
        userData: {},
        errorMessage: msg,
        errorCode: 500
      };
    });
}