import { useState, useContext } from 'react';
import { Card, userContext, updateUser, addComma } from './context';


export default function Withdraw(){
    //import global context
    const [currentUser, setCurrentUser] = useContext(userContext);

    const [empty, setEmpty] = useState(true);


    //set total accouding to the user input
    const handleSubmit = async (e)=>{
        e.preventDefault();
        const form = e.target;
        const amount = Number(form.num.value);
        if (!Number.isInteger(amount) || amount <= 0) {
            alert('Please enter a positive whole number');
            return;
        }

        //update the database
        const { ok, error } = await updateUser(currentUser.email, -amount, setCurrentUser);
        if (ok) {
            alert(`You withdrew: $ ${addComma(amount)}`);
            form.reset();
            setEmpty(true);
        } else {
            alert(`Transaction failed: ${error}`);
        }
    };

    return (
        <>
        { currentUser 
            ?
            (<div className="container-fluid main-container">
                <Card
                txtcolor="dark"
                header="Withdraw"
                text={`${currentUser.name}'s account balance $${addComma(currentUser.balance)}`}
                body={(
                <div className="container">
                    <form onSubmit={handleSubmit}>
                        <span>$ </span>
                        <input type="number" name="num" min="1" max={currentUser.balance} step="1" onChange={e=>setEmpty(!(Number(e.target.value) > 0))}></input>
                        <br/>
                        <button type="submit" className="btn btn-danger mt-2" disabled={empty}>Withdraw</button>
                    </form>
                </div>)}
                />
            </div>)
        : <h5>Loading...</h5>}
        </>

    );
}