// ===== AuthHandle Element — Preview =====
// Renders a simple label in the Bubble editor (edit mode only).

function(instance, properties, context) {
    instance.canvas.append(
        '<div style="padding:10px;background:#1a1a2e;color:#e0e0e0;border-radius:8px;' +
        'font-family:Inter,sans-serif;font-size:13px;text-align:center;border:1px solid #333;">' +
        '🔒 Auth Manager (httpOnly Cookies)' +
        '</div>'
    );
}