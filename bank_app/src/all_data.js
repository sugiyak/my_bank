import { useState, useEffect } from 'react';
import { Card, addComma } from './context';
import { listAccounts } from './api';

export default function AllData(){
    const [allData, setAllData] = useState(null);
    const [error, setError] = useState('');

    useEffect(()=>{
        listAccounts()
            .then(setAllData)
            .catch((err)=>setError(err.message));
    },[]);
    return (
    <>
        { error
            ?
            <h5 className="m-3">{error}</h5>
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
                         {allData.map((user, i)=>{    
                            return (
                            <tr key={i}>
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