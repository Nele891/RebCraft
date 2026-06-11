window.ROLE_PERMISSIONS = {
    "Vlasnik": {
        canAcceptTickets: true,
        canRejectTickets: true,
        canDeleteTickets: true,
        canViewUsers: true,
        canEditRoles: true,
        canReplyTickets: true
    },

    "Admin": {
        canAcceptTickets: true,
        canRejectTickets: true,
        canDeleteTickets: false,
        canViewUsers: true,
        canEditRoles: false,
        canReplyTickets: true
    },

    "Developer": {
        canAcceptTickets: true,
        canRejectTickets: true,
        canDeleteTickets: false,
        canViewUsers: true,
        canEditRoles: false,
        canReplyTickets: true
    },

    "Member": {
        canAcceptTickets: false,
        canRejectTickets: false,
        canDeleteTickets: false,
        canViewUsers: false,
        canEditRoles: false,
        canReplyTickets: false
    }
};

function hasPermission(user, permission) {
    if (!user) return false;

    let role = user.role || "Member";
    let perms = window.ROLE_PERMISSIONS?.[role];

    if (!perms) return false;

    // 👑 NeLe FULL ACCESS OVERRIDE
    if (user.username === "NeLe") return true;

    return !!perms[permission];
}