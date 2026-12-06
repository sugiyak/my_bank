import { useState, useContext } from 'react';
import { Card, userContext, addComma } from './context';
import { transact } from './api';


export default function Deposit(){
    //import global context
    const [currentUser, setCurrentUser] = useContext(userContext);

    const [empty, setEmpty] = useState(true);
    const [status, setStatus] = useState('');
    const [busy, setBusy] = useState(false);

    //set total accouding to the user input
    const handleSubmit = async (e)=>{
        e.preventDefault();
        const form = e.target;
        const amount = Number(form.num.value);
        setBusy(true);
        try {
            //the server checks the amount (and the balance for withdrawals) and returns the updated account
            setCurrentUser(await transact('deposit', amount));
            setStatus(`You deposited $${addComma(amount)}.`);
            form.reset();
            setEmpty(true);
        } catch (error) {
            setStatus(`Error: ${error.message}`);
        } finally {
            setBusy(false);
        }
        };

    return (
        <>
        { currentUser 
            ?
            (<div className="container-fluid main-container">
                <Card
                txtcolor="dark"
                header="Deposit"
                text={`${currentUser.name}'s account balance $${addComma(currentUser.balance)}`}
                status={status}
                body={(
                <div className="container">
                    <form onSubmit={handleSubmit}>
                        <span>$ </span>
                        <input type="number" name="num" min="0.01" step="0.01" onChange={e=>setEmpty(!(Number(e.target.value) > 0))}></input>
                        <br/>
                        <button type="submit" className="btn btn-success mt-2" disabled={empty||busy}>Deposit</button>
                    </form>
                </div>)}
                />
            </div>)
        : <h5>Loading...</h5>}
        </>

    );
}