// js/account.js - download my data / delete my account (Firebase compat SDK).
async function hpCollectMyData(user) {
    const profileSnap = await db.collection('users').doc(user.uid).get();
    const apps = await db.collection('applications').where('userId', '==', user.uid).get();
    const toPlain = (v) => JSON.parse(JSON.stringify(v, (k, x) =>
        x && typeof x === 'object' && typeof x.seconds === 'number' && typeof x.nanoseconds === 'number'
            ? new Date(x.seconds * 1000).toISOString() : x));
    return {
        data: {
            exportedAt: new Date().toISOString(),
            account: { uid: user.uid, email: user.email },
            profile: profileSnap.exists ? toPlain(profileSnap.data()) : null,
            applications: apps.docs.map(d => ({ id: d.id, ...toPlain(d.data()) }))
        },
        apps
    };
}

async function exportMyData() {
    const user = auth.currentUser;
    if (!user) return alert('Please sign in first.');
    try {
        const { data } = await hpCollectMyData(user);
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `hirepilot-data-${new Date().toISOString().slice(0, 10)}.json`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    } catch (err) {
        alert('Export failed: ' + err.message);
    }
}

async function deleteMyAccount() {
    const user = auth.currentUser;
    if (!user) return alert('Please sign in first.');
    if (prompt('This permanently deletes your account, resume and applications. Type DELETE to confirm.') !== 'DELETE') return;
    try {
        const { apps } = await hpCollectMyData(user);
        for (const d of apps.docs) await d.ref.delete();
        await db.collection('users').doc(user.uid).delete();
        await user.delete();
        alert('Your account has been deleted.');
        window.location.href = 'index.html';
    } catch (err) {
        if (err && err.code === 'auth/requires-recent-login') {
            alert('For your security, please log out, log in again and then repeat the deletion.');
        } else {
            alert('Deletion failed: ' + err.message);
        }
    }
}
