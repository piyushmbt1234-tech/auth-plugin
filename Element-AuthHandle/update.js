// ===== AuthHandle Element — Update =====
// Re-publishes state whenever element properties change.

function(instance, properties, context) {
    instance.publishState('is_user_logged_in', BubbleAuthStorage.isLoggedIn());
    instance.publishState('user_data', BubbleAuthStorage.getUserData() || {});
    instance.publishState('session_start', BubbleAuthStorage.memory.sessionStart || 0);
    instance.publishState('last_error_message', BubbleAuthStorage.memory.lastErrorMessage || '');
    instance.publishState('last_error_code', BubbleAuthStorage.memory.lastErrorCode || 0);
    instance.publishState('auth_token', ''); // Always empty — httpOnly
}