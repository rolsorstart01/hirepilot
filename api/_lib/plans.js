// api/_lib/plans.js - server-side source of truth for prices (must match pricing.html).
const PLANS = {
    single: { rupees: 199, credits: 1 },
    pro: { rupees: 1499, credits: 50 },
    elite: { rupees: 3999, credits: 1000 } // "Unlimited" - adjust as needed
};
module.exports = { PLANS };
