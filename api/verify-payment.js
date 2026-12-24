// api/verify-payment.js - verifies the Razorpay signature and order on the server,
// then adds credits once per payment (idempotent) using a service account.
const crypto = require('crypto');
const {
    rateLimit, verifyFirebaseUser, jsonBody, razorpayRequest, razorpayKeys,
    firestoreCreate, firestoreMerge, firestoreIncrement, safeEqualHex
} = require('./_lib/security');
const { PLANS } = require('./_lib/plans');

const ID_RE = /^[A-Za-z0-9_]{6,64}$/;
const SIG_RE = /^[a-f0-9]{64}$/;

module.exports = async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
    if (!rateLimit(req, res, 'verify-payment', 20, 60 * 1000)) return;
    try {
        const user = await verifyFirebaseUser(req);
        if (!user) return res.status(401).json({ error: 'Please sign in again.' });

        const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = jsonBody(req);
        if (!ID_RE.test(razorpay_order_id || '') || !ID_RE.test(razorpay_payment_id || '') ||
            !SIG_RE.test(razorpay_signature || '')) {
            return res.status(400).json({ error: 'Invalid payment details.' });
        }
        const { keySecret } = razorpayKeys();
        const expected = crypto.createHmac('sha256', keySecret)
            .update(`${razorpay_order_id}|${razorpay_payment_id}`).digest('hex');
        if (!safeEqualHex(expected, razorpay_signature)) {
            return res.status(400).json({ error: 'Payment verification failed.' });
        }

        const order = await razorpayRequest('GET', `orders/${encodeURIComponent(razorpay_order_id)}`);
        const notes = order.notes || {};
        if (notes.uid !== user.uid) return res.status(403).json({ error: 'This order belongs to another account.' });
        if (order.status !== 'paid') return res.status(400).json({ error: 'Payment not completed yet.' });
        const plan = PLANS[notes.plan];
        if (!plan || Number(order.amount) !== plan.rupees * 100) {
            return res.status(400).json({ error: 'Order does not match a plan.' });
        }

        const firstTime = await firestoreCreate('payments', razorpay_payment_id, {
            uid: user.uid, orderId: razorpay_order_id, plan: notes.plan,
            amountPaise: Number(order.amount), createdAt: new Date()
        });
        if (firstTime) {
            await firestoreMerge(`users/${user.uid}`, {
                status: 'active', lastPaymentId: razorpay_payment_id, lastPaymentAt: new Date()
            });
            await firestoreIncrement(`users/${user.uid}`, 'credits', plan.credits);
        }
        return res.status(200).json({ ok: true });
    } catch (err) {
        console.error('verify-payment failed:', err && err.message);
        return res.status(500).json({ error: 'Could not verify payment.' });
    }
};
