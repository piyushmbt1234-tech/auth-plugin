// ===== Authenticated API Request Action (httpOnly Cookies) =====
// Generic action for calling ANY backend endpoint with auth.
// Browser auto-sends the httpOnly cookie — no Authorization header needed.
// Backend reads token from req.cookies.auth_token instead of req.headers.authorization.

function(properties, context) {
    var endpoint = properties.apiEndpoint;
    var method = properties.httpMethod || 'GET';
    var body = properties.requestBody;
    var headers = properties.headers;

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
            responseData: {},
            errorMessage: 'Endpoint must use HTTPS for security',
            errorCode: 400
        };
    }

    // Check if user is logged in
    if (!BubbleAuthStorage.isLoggedIn()) {
        BubbleAuthStorage.setError('User not authenticated', 401);
        return {
            success: false,
            responseData: {},
            errorMessage: 'User not authenticated. Please log in first.',
            errorCode: 401
        };
    }

    // Build request options
    var requestOptions = {
        method: method,
        credentials: 'include', // CRITICAL: auto-sends httpOnly cookie
        headers: Object.assign({ 'Content-Type': 'application/json' }, customHeaders)
    };

    // Only attach body for methods that support it
    if (body && method !== 'GET' && method !== 'HEAD') {
        requestOptions.body = body;
    }

    // Make the authenticated request
    return BubbleAuthStorage.makeAuthenticatedRequest(endpoint, requestOptions)
        .then(function (result) {
            if (!result.ok) {
                // If 401, session expired
                if (result.status === 401) {
                    context.triggerEvent('User Logged Out');
                }

                BubbleAuthStorage.setError(result.error, result.status);

                return {
                    success: false,
                    responseData: {},
                    errorMessage: result.error,
                    errorCode: result.status
                };
            }

            return {
                success: true,
                responseData: result.data,
                errorMessage: '',
                errorCode: 0
            };
        })
        .catch(function (error) {
            var msg = error.message || 'Request failed';
            BubbleAuthStorage.setError(msg, 500);

            return {
                success: false,
                responseData: {},
                errorMessage: msg,
                errorCode: 500
            };
        });
}
