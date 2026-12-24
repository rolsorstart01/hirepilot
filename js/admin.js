// js/admin.js
// Admin access is based on the signed-in Firebase user having role "admin" in
// users/{uid} (set in the Firebase console). Firestore rules enforce the same
// check, so non-admins cannot read other users' data even from the console.
async function accessAdmin() {
    const user = auth.currentUser;
    if (!user) {
        window.location.href = 'login.html';
        return;
    }
    try {
        const me = await db.collection('users').doc(user.uid).get();
        if (!me.exists || me.data().role !== 'admin') {
            alert('Access denied. Admins only.');
            return;
        }
        document.getElementById('admin-login').style.display = 'none';
        document.getElementById('admin-dashboard').style.display = 'block';
        loadAdminData();
    } catch (err) {
        alert('Access denied.');
    }
}

async function loadAdminData() {
    const users = await db.collection('users').get();
    let totalRevenue = 0;

    users.forEach(u => {
        const data = u.data();
        if (data.status === 'active') totalRevenue += 1499; // Simple estimation
    });

    document.getElementById('total-revenue').innerText = `₹${totalRevenue}`;
    document.getElementById('user-count').innerText = users.size;
}
