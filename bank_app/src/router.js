//importing components
import CreateAccount from './create_account';
import NavBar from './navbar';
import Home from './home';
import AllData from './all_data';
import Deposit from './deposit';
import Withdraw from './withdaw';
import AccountInfo from './account_info';
import Login from './login';
import Logout from './logout';

//importing functional modules
import { Routes, Route, HashRouter } from "react-router-dom";
import { useState, useEffect } from 'react';
import { userContext } from './context';
import { getMyAccount } from './api';
import { Hub } from 'aws-amplify/utils';


function Router() {
  //the signed-in user's bank account (null when signed out)
  const [currentUser, setCurrentUser] = useState(null);

  useEffect(()=>{
    const load = async ()=>{
      try {
        setCurrentUser(await getMyAccount());
      } catch (error) {
        // 401: signed out. 404: mid sign-up; create_account.js sets the user once the profile exists.
        if (error.status !== 401 && error.status !== 404) console.log(`could not load account: ${error.message}`);
      }
    };
    load(); //restore the session after a refresh
    return Hub.listen('auth', ({ payload })=>{
      if (payload.event === 'signedIn') load();
      if (payload.event === 'signedOut' || payload.event === 'tokenRefresh_failure') setCurrentUser(null);
    });
  }, []);

  return (
    <userContext.Provider value={[currentUser, setCurrentUser]}>
      <HashRouter>
        <NavBar/>
        <Routes>
          <Route exact path='/' element={<Home/>}/>
          <Route path='/create_account/' element={<CreateAccount/>}/>
          <Route path='/login/'  element={<Login/>}/>
          <Route path='/logout/' element={<Logout/>}/>
          <Route path='/deposit/' element={<Deposit/>}/>
          <Route path='/withdraw/' element={<Withdraw/>}/>
          <Route path='/all_data/' element={<AllData/>}/>
          <Route path='/account_info/' element={<AccountInfo/>}/>
        </Routes>
      </HashRouter>
    </userContext.Provider>
  );
}

export default Router;
