import { Link } from "react-router-dom";
import { createContext } from 'react';

import { auth } from './firebaseConfig';

//global state for current user status
export const userContext = createContext();

//add comma to the account balance
export const addComma = (total)=>{
    return Number(total || 0).toLocaleString()
}

//send an authenticated request to the api server.
//a fresh Firebase ID token is fetched on every call (getIdToken refreshes it when it has expired).
//returns { ok, data } where data is the parsed JSON body (or { error } on failure).
export async function apiFetch(path, options = {}){
  try {
    if (!auth.currentUser) return { ok: false, data: { error: 'Not signed in' } };
    const token = await auth.currentUser.getIdToken();
    const res = await fetch(`${process.env.REACT_APP_custom_api_url}${path}`, {
      ...options,
      headers: {
        ...(options.headers || {}),
        'Authorization': 'Bearer ' + token
      }
    });
    let data;
    try { data = await res.json(); } catch { data = { error: res.statusText || 'Unexpected response' }; }
    return { ok: res.ok, data };
  } catch (error) {
    console.log(`error message from context.js/apiFetch: ${error.message}`);
    return { ok: false, data: { error: error.message } };
  }
}

//fetch the signed-in user's account info; returns null when it can't be loaded
export async function findUser(email){
  const { ok, data } = await apiFetch(`/account/search/${encodeURIComponent(email)}`);
  return ok ? data : null;
}

//deposit (positive amount) or withdraw (negative amount); updates currentUser on success.
//returns { ok, error }
export async function updateUser(email, amount, setCurrentUser){
  const { ok, data } = await apiFetch(`/account/update/${encodeURIComponent(email)}/${amount}`, { method: 'POST' });
  if (ok) setCurrentUser(data);
  return { ok, error: ok ? null : data.error };
};

export function HomeCard(props){
    return (
        <div className="card m-3 border-dark border-3 rounded-3 btn btn-light" style={{maxWidth: "15rem"}}>
            <Link to={props.link} style={{ textDecoration: 'none' }} className="card-body text-dark">
                {props.title && (<h5 className="card-title">{props.title}</h5>)}
                {props.text && (<p className="card-text">{props.text}</p>)}
                {props.image && (<img src={props.image} className="img-fluid" style={{background:"none"}} alt="Responsive"/>)}
                {props.status && (<div id="createStatus">{props.status}</div>)}
            </Link>
        </div>
    );
    
}

export function Card(props){
    function classes(){
        const bg  = props.bgcolor ? ' bg-' + props.bgcolor : '';
        const txt = props.txtcolor ? ' text-' + props.txtcolor: ' text-white';
        return 'card border-dark border-3 rounded-3 mx-auto mt-5' + bg + txt;
      }

    return (
        <div className={classes()} style={{maxWidth: "40rem"}}>
        <div className="card-header bg-dark text-white">{props.header}</div>
        <div className="card-body">
          {props.title && (<h5 className="card-title">{props.title}</h5>)}
          {props.text && (<p className="card-text">{props.text}</p>)}
          {props.body}
          {props.status && (<div id='createStatus'>{props.status}</div>)}
        </div>
      </div>      
    );
    
}