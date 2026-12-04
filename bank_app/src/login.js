import { useState, useContext } from 'react';
import { Card, userContext } from './context';
import { signInWithEmailAndPassword } from "firebase/auth";
import { auth } from './firebaseConfig';
import Home from './home';
import { getMyAccount } from './api';

export default function Login(){
    //import global context
    const [currentUser, setCurrentUser] = useContext(userContext)
    const [status, setStatus] = useState('');

    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');


    async function handleLogin(){
        try {
            await signInWithEmailAndPassword(auth, email, password);
            setCurrentUser(await getMyAccount());
        } catch (error){
            if (error.status === 404) setStatus('Signed in, but no bank account was found. Create one first.');
            else if (String(error.code).startsWith('auth/')) setStatus('Error: wrong email or password.');
            else setStatus(`Error: ${error.message}`);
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