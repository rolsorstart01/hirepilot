function hpEscape(value) {
    return String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

auth.onAuthStateChanged(async (user) => {
    if (!user) {
        window.location.href = 'login.html';
        return;
    }

    document.getElementById('user-name').innerText = user.email.split('@')[0];

    // Load Stats
    const appsSnapshot = await db.collection('applications')
        .where('userId', '==', user.uid).get();

    document.getElementById('total-applied').innerText = appsSnapshot.size;

    const list = document.getElementById('app-list');
    list.innerHTML = '';

    appsSnapshot.forEach(doc => {
        const app = doc.data();
        list.innerHTML += `
            <tr>
                <td>${hpEscape(app.jobTitle)}</td>
                <td>${hpEscape(app.company)}</td>
                <td><span class="badge">${hpEscape(app.status)}</span></td>
                <td>${app.timestamp?.toDate().toLocaleDateString() || 'Today'}</td>
                <td><button onclick="downloadResume('${hpEscape(doc.id)}')">View AI Resume</button></td>
            </tr>
        `;
    });
});
document.addEventListener('DOMContentLoaded', () => {
    // Check if auth is defined
    if (typeof auth !== 'undefined') {
        auth.onAuthStateChanged((user) => {
            if (user) {
                console.log("User is logged in:", user.email);
            }
        });
    } else {
        console.error("Firebase Auth not initialized. Check script order.");
    }
});