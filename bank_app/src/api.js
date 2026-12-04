import { auth } from './firebaseConfig';

const API_URL = (process.env.REACT_APP_API_URL || process.env.REACT_APP_custom_api_url || '').replace(/\/$/, '');

// Calls the MyBank API as the signed-in user.
// A fresh Firebase ID token is fetched on every call, so expired tokens are never sent.
// Throws an Error with the server's message when the request fails.
export async function api(path, { method = 'GET', body } = {}) {
    const user = auth.currentUser;
    if (!user) throw new Error('Please sign in first.');
    const token = await user.getIdToken();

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
