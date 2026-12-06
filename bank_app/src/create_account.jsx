import { useState, useContext } from 'react';
import { Link } from "react-router-dom";
import { Card, userContext } from './context';
import { signUp, signIn, signOut } from 'aws-amplify/auth';
import { authErrorMessage } from './authConfig';
import { createAccount, signedInEmail } from './api';

export default function CreateAccount(){
    const [status, setStatus] = useState('');

    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [role, setRole] = useState('customer');
    const [busy, setBusy] = useState(false);

    //import global context
    const [currentUser, setCurrentUser] = useContext(userContext)
    

    //check if user actually input credentials.
    function validate(field, label){
        if (!field) {
          setStatus('Error: ' + label);
          return false;
        }
        return true;
    }
    //sign up with Cognito, then create the bank profile
    function handleCreate(){
      if (!validate(name,     'name'))     return;
      if (!validate(email,    'email'))    return;
      if (!validate(password, 'password')) return;
      if (password.length < 8) { setStatus('Error: use at least 8 characters for the password'); return; }

      (async ()=>{
        setBusy(true);
        try {
            const cleanEmail = email.trim().toLowerCase();
            // 1. sign up and sign in with Cognito (it stores and checks the password; our database never sees it).
            //    If an earlier attempt created the login but not the bank profile, that session is reused.
            const current = await signedInEmail();
            if (current !== cleanEmail) {
                if (current) await signOut();
                await signUp({ username: cleanEmail, password, options: { userAttributes: { email: cleanEmail } } });
                await signIn({ username: cleanEmail, password });
            }
            // 2. create the bank profile for that user
            setCurrentUser(await createAccount(name.trim(), role));
        } catch (error){
            setStatus(`Error: ${error.status ? error.message : authErrorMessage(error)}`);
        } finally {
            setBusy(false);
        }
      })();
    }

    return (

        <div className="container-fluid" style={{height:"80vh"}}>
            <Card
                txtcolor="dark"
                header="Create account"
                status={status}
                body={!currentUser ? (
                    <>
                        Name<br/>
                        <input type="input" className="form-control" id="name" placeholder="Enter name" value={name} onChange={e => setName(e.currentTarget.value)} /><br/>
                        Email address<br/>
                        <input type="input" className="form-control" id="email" placeholder="Enter email" value={email} onChange={e => setEmail(e.currentTarget.value)}/><br/>
                        Password<br/>
                        <input type="password" className="form-control" id="password" placeholder="Enter password" value={password} onChange={e => setPassword(e.currentTarget.value)}/>
                        <small className="text-muted">At least 8 characters, including a lowercase letter and a number.</small><br/><br/>
                        Select your role:&nbsp; 
                        <select type="input" id="role" onChange={(e) =>{setRole(e.currentTarget.value)}}>
                            <option value="customer">Customer</option>
                            <option value="staff">Staff</option>
                        </select><br/>
                        <small className="text-muted">Staff accounts can also see a list of all accounts (emails are partly hidden).</small><br/><br/>
                        <button type="submit" className="btn btn-warning" onClick={handleCreate} disabled={busy||!name||!email||!password}>{busy ? 'Creating…' : 'Create Account'}</button>
                    </>
                ):(
                    <>
                        <h5>You are logged in.</h5>
                        <h5>It is time to deposit your money!</h5>
                        <Link to="/deposit/"><button className="btn btn-warning">Go!</button></Link>

                    </>               
                )}
            />
        </div>
    );
}