# MyBank

MyBank is a mock bank app. 
It is a secured three layered app and composed of frontend, api, database(MongoDB Atlas).
This app is intended to be used on heroku.


This app was made as a capstone project for MIT professional certificate for full-stack development program.

## Features
* Create accounts
* Login/logout
* Deposit/Withdraw
* Data browser
* Authenticated interactions between frontend and api and database server
* Responsive design


## Used technology
* React.js
* Node.js
* Express
* Plain CSS
* Bootstrap
* Javascript
* MongoDB(Mongoose)
* Firebase authentivation

## How to use
To use this app, you need to get firebase api keys for authorization and your mongodb atlas URI. 
Each keys can be obtainable via the following pages:

#### Frontend firebase api key
* https://console.firebase.google.com => yourproject => setting(general) => generate api key for a web app
#### Backend(admin) firebase api key
*  https://console.firebase.google.com => yourproject => setting(service account) => generate private key for a web app
#### mongodb URI
* https://www.mongodb.com/basics/create-database

Save api keys in .env files. Frontend api goes under bank_app folder and other two goes under bank_app_api folder.



## Security notes
* Every API endpoint requires a valid Firebase ID token (`Authorization: Bearer <token>`).
  Users can only read and change their own account; `/account/all` and reading other accounts are staff-only.
* New accounts are always created with the `customer` role. To make someone staff, set `role: "staff"`
  on their document in MongoDB directly (e.g. `db.users.updateOne({email: "..."}, {$set: {role: "staff"}})`).
* Passwords are handled only by Firebase and are no longer stored in MongoDB. If your database contains
  accounts created by older versions, remove the stored plaintext passwords:
  `db.users.updateMany({}, {$unset: {password: ""}})`.
* Optionally set `CORS_ORIGIN` on the API (comma-separated list, e.g. `https://your-frontend.herokuapp.com`)
  to only accept browser requests from your frontend.
