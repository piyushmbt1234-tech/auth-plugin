// ===== Sign Up Action (httpOnly Cookies) =====
// Backend must return Set-Cookie header with httpOnly JWT.
// Response body should contain user data only (NOT the token).

function(properties, context) {
  var endpoint = properties.apiEndpoint;
  var method = properties.httpMethod || 'POST';
  var body = properties.requestBody;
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

  // Validate endpoint is HTTPS (security requirement)
  if (endpoint && endpoint.indexOf('https://') !== 0 && endpoint.indexOf('http://localhost') !== 0) {
    BubbleAuthStorage.setError('Endpoint must use HTTPS', 400);
    return {
      success: false,
      userData: {},
      errorMessage: 'Endpoint must use HTTPS for security',
      errorCode: 400
    };
  }

  var requestOptions = {
    method: method,
    credentials: 'include', // CRITICAL: allows backend to set httpOnly cookie
    headers: Object.assign({ 'Content-Type': 'application/json' }, customHeaders),
    body: body
  };

  return fetch(endpoint, requestOptions)
    .then(function (response) {
      if (!response.ok) {
        return response.json().then(function (err) {
          var msg = err.error || err.message || 'Sign up failed';
          throw { message: msg, code: response.status };
        });
      }
      return response.json();
    })
    .then(function (data) {
      // Extract user data from response
      var userData = data[userFieldName] || data;

      // Store user data in memory (token is in httpOnly cookie — NOT accessible)
      BubbleAuthStorage.setUserData(userData);

      // Trigger Bubble event
      context.triggerEvent('User Signed Up');

      return {
        success: true,
        userData: userData,
        errorMessage: '',
        errorCode: 0
      };
    })
    .catch(function (error) {
      var msg = error.message || 'Sign up failed';
      var code = error.code || 400;
      BubbleAuthStorage.setError(msg, code);

      return {
        success: false,
        userData: {},
        errorMessage: msg,
        errorCode: code
      };
    });
}
