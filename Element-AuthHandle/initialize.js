// ===== AuthHandle Element — Initialize =====
// Sets up auth state polling. Checks auth on init.
// Publishes exposed states from BubbleAuthStorage to Bubble.

function(instance, properties, context) {

    // Initial auth check — browser will send httpOnly cookie
    BubbleAuthStorage.checkAuthStatus().then(function () {
        publishStates();
    });

    // Publish current states to Bubble
    function publishStates() {
        instance.publishState('is_user_logged_in', BubbleAuthStorage.isLoggedIn());
        instance.publishState('user_data', BubbleAuthStorage.getUserData() || {});
        instance.publishState('session_start', BubbleAuthStorage.memory.sessionStart || 0);
        instance.publishState('last_error_message', BubbleAuthStorage.memory.lastErrorMessage || '');
        instance.publishState('last_error_code', BubbleAuthStorage.memory.lastErrorCode || 0);
        instance.publishState('auth_token', ''); // Always empty — httpOnly cookie is invisible to JS
    }

    // Poll for state changes every 500ms
    setInterval(publishStates, 500);

    // Publish initial states
    publishStates();
}