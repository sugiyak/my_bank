import { useState, useContext } from 'react';
import { Link } from "react-router-dom";
import { Card, userContext, apiFetch } from './context';
import { createUserWithEmailAndPassword } from "firebase/auth";
import { auth } from './firebaseConfig';

export default function CreateAccount(){
    const [status, setStatus] = useState('');

    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');

    //import global context
    const [currentUser, setCurrentUser] = useContext(userContext)
    

    //check if user actually input credentials.
    function validate(field, label){
        if (!field) {
          setStatus('Error: ' + label);
          setTimeout(() => setStatus(''),3000);
          return false;
        }
        return true;
    }
    //create an user objecxt and add it to context.users and context
    function handleCreate(){
      if (!validate(name,     'name'))     return;
      if (!validate(email,    'email'))    return;
      if (!validate(password, 'password')) return;
      if (password.length<8){alert('Please use more than 7 characters for password');
      return;};

      (async ()=>{
        try {
            // sign up on firebase first; the api derives the account email from the Firebase token
            await createUserWithEmailAndPassword(auth, email, password);

            // create the bank account (role is always "customer"; staff is assigned by an administrator)
            const { ok, data } = await apiFetch('/account/create', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name })
            });
            if (!ok) {
                setStatus(`Error: ${data.error}`);
                return;
            }
            setCurrentUser(data);
            setPassword('');
        } catch (error){
            console.log(error.message)
            setStatus(`Error: ${error.message}`);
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
                        <input type="email" className="form-control" id="email" placeholder="Enter email" value={email} onChange={e => setEmail(e.currentTarget.value)}/><br/>
                        Password<br/>
                        <input type="password" className="form-control" id="password" placeholder="Enter password" value={password} onChange={e => setPassword(e.currentTarget.value)}/><br/>
                        <button type="submit" className="btn btn-warning" onClick={handleCreate} disabled={!name||!email||!password}>Create Account</button>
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