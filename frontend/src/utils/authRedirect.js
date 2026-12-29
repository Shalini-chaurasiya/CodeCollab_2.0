export function getAuthRedirect(searchParams) {
    const redirect = searchParams.get("redirect") ?? "";
    const invitation = /^\/join\/([a-z0-9]{8})$/i.exec(redirect);
    return invitation ? `/join/${invitation[1].toUpperCase()}` : "/dashboard";
}

export function authLink(path, searchParams) {
    const target = getAuthRedirect(searchParams);
    return target === "/dashboard" ? path : path + "?redirect=" + encodeURIComponent(target);
}
