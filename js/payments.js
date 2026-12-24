// js/payments.js
// The server creates the order (price is decided server-side) and verifies the
// payment signature before any credits are added.
async function checkout(amount, planType) {
    const user = auth.currentUser;
    if (!user) return window.location.href = 'login.html';

    try {
        const token = await user.getIdToken();
        const orderRes = await fetch('/api/create-order', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
            body: JSON.stringify({ planType })
        });
        const order = await orderRes.json();
        if (!orderRes.ok) throw new Error(order.error || 'Could not start payment');

        const options = {
            "key": order.keyId || RAZORPAY_KEY_ID,
            "amount": order.amount,
            "currency": order.currency || "INR",
            "order_id": order.id,
            "name": "HirePilot",
            "description": `${planType} Plan Purchase`,
            "handler": async function (response) {
                const freshToken = await user.getIdToken();
                const verifyRes = await fetch('/api/verify-payment', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${freshToken}` },
                    body: JSON.stringify({
                        razorpay_order_id: response.razorpay_order_id,
                        razorpay_payment_id: response.razorpay_payment_id,
                        razorpay_signature: response.razorpay_signature
                    })
                });
                if (!verifyRes.ok) {
                    alert('We received your payment but could not confirm it yet. Please contact support with payment ID ' + response.razorpay_payment_id);
                    return;
                }
                alert('Payment confirmed!');
                window.location.href = 'dashboard.html';
            },
            "prefill": { "email": user.email },
            "theme": { "color": "#2563eb" }
        };
        const rzp = new Razorpay(options);
        rzp.open();
    } catch (err) {
        alert('Payment error: ' + err.message);
    }
}
