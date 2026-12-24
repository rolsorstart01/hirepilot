// api/create-order.js - creates a Razorpay order for a signed-in user.
// The amount comes from api/_lib/plans.js, never from the browser.
const { rateLimit, verifyFirebaseUser, jsonBody, razorpayRequest, razorpayKeys } = require('./_lib/security');
const { PLANS } = require('./_lib/plans');

module.exports = async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
    if (!rateLimit(req, res, 'create-order', 10, 60 * 1000)) return;
    try {
        const user = await verifyFirebaseUser(req);
        if (!user) return res.status(401).json({ error: 'Please sign in again.' });
        const { planType } = jsonBody(req);
        if (typeof planType !== 'string' || !Object.prototype.hasOwnProperty.call(PLANS, planType)) {
            return res.status(400).json({ error: 'Invalid plan.' });
        }
        const order = await razorpayRequest('POST', 'orders', {
            amount: PLANS[planType].rupees * 100,
            currency: 'INR',
            receipt: `hp_${Date.now()}`,
            notes: { uid: user.uid, plan: planType }
        });
        return res.status(200).json({ id: order.id, amount: order.amount, currency: order.currency, keyId: razorpayKeys().keyId });
    } catch (err) {
        console.error('create-order failed:', err && err.message);
        return res.status(500).json({ error: 'Could not create order.' });
    }
};
