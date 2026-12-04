import { useState, useEffect } from 'react';
import { Card, apiFetch, addComma } from './context';

export default function AllData(){
    const [allData, setAllData] = useState(null);
    const [error, setError] = useState(null);

    useEffect(()=>{
        //fetch all data (staff only; enforced by the api)
        (async function(){
            const { ok, data } = await apiFetch('/account/all');
            if (ok) setAllData(data);
            else setError(data.error);
        })();
    },[]);
    return (
    <>
        { error
            ?
            <h5>{error}</h5>
            : allData === null
            ?
            <h5>Loading...</h5>
            :
            (
                <Card
                txtcolor="dark"
                 header="All data in store"
                 body={(
                     <table className="table">
                         <thead>
                             <tr>
                                <th scope="col">Name</th>
                                <th scope="col">Email</th>
                                <th scope="col">Balance</th>
                             </tr>
                         </thead>
                         <tbody>
                         {allData.map((user)=>{    
                            return (
                            <tr key={user.email}>
                                <td>{user.name}</td>
                                <td>{user.email}</td>
                                <td>{addComma(user.balance)}</td>
                            </tr>
                            )})}
                         </tbody>
                     </table>
                 )}
                />
            )
        }
    </>
    )
};