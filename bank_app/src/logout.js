import { useContext } from 'react';
import { Card, userContext } from './context';
import { signOut } from 'aws-amplify/auth';
import Home from './home';

export default function Logout(){
    //import global context
    const [currentUser, setCurrentUser] = useContext(userContext)

    const handleLogout = async ()=>{
        await signOut();
        setCurrentUser(null);
    }

    return (
            currentUser ?
            <Card
                txtcolor="dark"
                header="Logout"
                body={(
                        <>
                            <h1>Logout?</h1>             
                            <button type="submit" className="btn btn-warning" onClick={handleLogout}>Logout</button>
                        </>)
            }/>
            :
            <Home/>
            
            );
}