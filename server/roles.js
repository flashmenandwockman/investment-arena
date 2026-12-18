// Rollen: Admins (role = 'admin') und Free-Homes-Mitglieder (Login über Free Homes). Von mehreren Modulen genutzt.
const isAdmin = u => !!u && u.role === 'admin';
const isMember = u => !!u && (u.provider === 'freehomes' || isAdmin(u));
module.exports = {isAdmin, isMember};
