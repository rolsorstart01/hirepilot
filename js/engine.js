// Calls the server route /api/optimize; the Gemini key never reaches the browser.
async function optimizeResume(baseResume, jobDescription) {
    try {
        const token = await auth.currentUser.getIdToken();
        const response = await fetch('/api/optimize', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
            body: JSON.stringify({ baseResume, jobDescription })
        });
        const data = await response.json();
        if (!response.ok || !data.text) throw new Error(data.error || 'AI request failed');
        return data.text;
    } catch (error) {
        console.error("AI Error:", error);
        return baseResume; // Fallback
    }
}

// Autonomous Automation Loop
async function runAutomationLoop() {
    const user = auth.currentUser;
    const userData = (await db.collection('users').doc(user.uid).get()).data();

    if (userData.credits <= 0) return;

    // 1. Fetch Job Postings (Simulated search based on filters)
    const jobs = await fetchJobs(userData.filters);

    for (let job of jobs) {
        // 2. Rewrite Resume per job 
        const customResume = await optimizeResume(userData.baseResume, job.description);

        // 3. Record Application
        await db.collection('applications').add({
            userId: user.uid,
            jobTitle: job.title,
            company: job.company,
            resumeVersion: customResume,
            status: 'Applied',
            timestamp: firebase.firestore.FieldValue.serverTimestamp()
        });

        // 4. Deduct Credit
        await db.collection('users').doc(user.uid).update({
            credits: firebase.firestore.FieldValue.increment(-1)
        });
    }
}