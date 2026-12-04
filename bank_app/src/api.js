import { fetchAuthSession } from 'aws-amplify/auth';

const API_URL = (process.env.REACT_APP_API_URL || '').replace(/\/$/, '');

// The signed-in user's Cognito ID token, or null when signed out.
// Amplify refreshes it automatically when it's about to expire.
export async function getIdToken() {
    try {
        const { tokens } = await fetchAuthSession();
        return tokens?.idToken?.toString() || null;
    } catch {
        return null;
    }
}

// Email of the signed-in Cognito user, or null.
export async function signedInEmail() {
    try {
        const { tokens } = await fetchAuthSession();
        return tokens?.idToken?.payload?.email?.toLowerCase() || null;
    } catch {
        return null;
    }
}

// Calls the MyBank API as the signed-in user.
// Throws an Error with the server's message when the request fails.
export async function api(path, { method = 'GET', body } = {}) {
    const token = await getIdToken();
    if (!token) {
        const err = new Error('Please sign in first.');
        err.status = 401;
        throw err;
    }

    const res = await fetch(API_URL + path, {
        method,
        headers: {
            Authorization: `Bearer ${token}`,
            ...(body !== undefined && { 'Content-Type': 'application/json' }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
    });

    let data = null;
    try { data = await res.json(); } catch { /* empty or non-JSON body */ }
    if (!res.ok) {
        const err = new Error(data?.error || `Request failed (${res.status})`);
        err.status = res.status;
        throw err;
    }
    return data;
}

export const getMyAccount = () => api('/account/me');
export const createAccount = (name, role) => api('/account', { method: 'POST', body: { name, role } });
export const transact = (type, amount) => api('/account/me/transactions', { method: 'POST', body: { type, amount } });
export const listAccounts = () => api('/accounts');
