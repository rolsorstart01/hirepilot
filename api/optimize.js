// api/optimize.js
// Server-side Gemini call. The Gemini key stays in Vercel env (GEMINI_API_KEY) and is
// never sent to the browser. Only signed-in users may call it, with rate limits.
const { rateLimit, verifyFirebaseUser, jsonBody } = require('./_lib/security');

const MAX_RESUME = 15000;
const MAX_JOB = 10000;

module.exports = async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
    if (!rateLimit(req, res, 'optimize', 10, 60 * 1000)) return;

    try {
        const user = await verifyFirebaseUser(req);
        if (!user) return res.status(401).json({ error: 'Please sign in again.' });

        const { baseResume, jobDescription } = jsonBody(req);
        if (typeof baseResume !== 'string' || typeof jobDescription !== 'string' ||
            !baseResume.trim() || !jobDescription.trim() ||
            baseResume.length > MAX_RESUME || jobDescription.length > MAX_JOB) {
            return res.status(400).json({ error: 'Invalid resume or job description.' });
        }

        const apiKey = process.env.GEMINI_API_KEY;
        if (!apiKey) return res.status(500).json({ error: 'AI is not configured.' });

        const prompt = 'You are an ATS expert. Rewrite the resume below for the job description below. ' +
            'Match relevant keywords, keep it professional, and output only the final resume as plain text.\n\n' +
            `Job description:\n${jobDescription}\n\nBase resume:\n${baseResume}`;

        const response = await fetch(
            'https://generativelanguage.googleapis.com/v1beta/models/gemini-pro:generateContent',
            {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
                body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
            }
        );
        const data = await response.json();
        if (!response.ok) return res.status(502).json({ error: 'AI request failed.' });
        const text = data && data.candidates && data.candidates[0] && data.candidates[0].content &&
            data.candidates[0].content.parts && data.candidates[0].content.parts[0] &&
            data.candidates[0].content.parts[0].text;
        return res.status(200).json({ text: text || '' });
    } catch (err) {
        console.error('optimize failed:', err && err.message);
        return res.status(500).json({ error: 'AI request failed.' });
    }
};
