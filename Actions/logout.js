// ===== Log Out Action (httpOnly Cookies) =====
// Clears memory state + calls backend to invalidate/clear the httpOnly cookie.
// Backend should respond with Set-Cookie clearing the auth cookie.

function(properties, context) {
  var logoutEndpoint = properties.logoutEndpoint || null;

  // Call logout — clears memory + sends POST to backend
  BubbleAuthStorage.logout(logoutEndpoint)
    .then(function () {
      // Trigger Bubble event
      context.triggerEvent('User Logged Out');
    })
    .catch(function (error) {
      // Even if backend call fails, local state is already cleared
      context.triggerEvent('User Logged Out');
    });

  return {
    success: true
  };
}
