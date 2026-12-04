import { useState, useContext } from 'react';
import { Card, userContext } from './context';
import { signIn, signOut } from 'aws-amplify/auth';
import { authErrorMessage } from './authConfig';
import Home from './home';
import { getMyAccount, signedInEmail } from './api';

export default function Login(){
    //import global context
    const [currentUser, setCurrentUser] = useContext(userContext)
    const [status, setStatus] = useState('');

    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');


    async function handleLogin(){
        try {
            // a session without a bank profile can be left over from an unfinished sign-up
            if (await signedInEmail()) await signOut();
            const { isSignedIn } = await signIn({ username: email.trim().toLowerCase(), password });
            if (!isSignedIn) { setStatus('Error: this account needs an extra sign-in step that the demo does not support.'); return; }
            setCurrentUser(await getMyAccount());
        } catch (error){
            if (error.status === 404) setStatus('Signed in, but no bank account was found. Create one first.');
            else if (error.status) setStatus(`Error: ${error.message}`);
            else setStatus(`Error: ${authErrorMessage(error)}`);
        }
    }

    return (
        !currentUser ?
        <Card
        txtcolor="dark"
        header="Login"
        status={status}
        body={<>
                Email address<br/>
                <input type="input" className="form-control" id="email" placeholder="Enter email" value={email} onChange={e => setEmail(e.currentTarget.value)}/><br/>
                Password<br/>
                <input type="password" className="form-control" id="password" placeholder="Enter password" value={password} onChange={e => setPassword(e.currentTarget.value)}/><br/>
                <button type="submit" className="btn btn-warning" onClick={handleLogin}>Login</button>
            </>}/>
        :
        <Home/>

        )
}