// ===== Log In Action (httpOnly Cookies) =====
// Backend must return Set-Cookie header with httpOnly JWT.
// "Remember Me" is handled by the backend (different Max-Age).
// Frontend sends rememberMe flag in body so backend can decide.

function(properties, context) {
  var endpoint = properties.apiEndpoint;
  var method = properties.httpMethod || 'POST';
  var body = properties.requestBody;
  var headers = properties.headers;
  var rememberMe = properties.rememberMe || false;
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

  // Validate HTTPS
  if (endpoint && endpoint.indexOf('https://') !== 0 && endpoint.indexOf('http://localhost') !== 0) {
    BubbleAuthStorage.setError('Endpoint must use HTTPS', 400);
    return {
      success: false,
      userData: {},
      errorMessage: 'Endpoint must use HTTPS for security',
      errorCode: 400
    };
  }

  // Inject rememberMe into request body so backend can set appropriate Max-Age
  var requestBody = body;
  try {
    var parsedBody = JSON.parse(body);
    parsedBody.rememberMe = rememberMe;
    requestBody = JSON.stringify(parsedBody);
  } catch (e) {
    // Body isn't valid JSON — send as-is
    requestBody = body;
  }

  var requestOptions = {
    method: method,
    credentials: 'include', // CRITICAL: allows backend to set httpOnly cookie
    headers: Object.assign({ 'Content-Type': 'application/json' }, customHeaders),
    body: requestBody
  };

  return fetch(endpoint, requestOptions)
    .then(function (response) {
      if (!response.ok) {
        return response.json().then(function (err) {
          var msg = err.error || err.message || 'Login failed';
          throw { message: msg, code: response.status };
        });
      }
      return response.json();
    })
    .then(function (data) {
      // Extract user data from response
      var userData = data[userFieldName] || data;

      // Store user data in memory (token is in httpOnly cookie)
      BubbleAuthStorage.setUserData(userData);

      // Trigger Bubble event
      context.triggerEvent('User Logged In');

      return {
        success: true,
        userData: userData,
        errorMessage: '',
        errorCode: 0
      };
    })
    .catch(function (error) {
      var msg = error.message || 'Login failed';
      var code = error.code || 401;
      BubbleAuthStorage.setError(msg, code);

      return {
        success: false,
        userData: {},
        errorMessage: msg,
        errorCode: code
      };
    });
}
