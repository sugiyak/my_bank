# MyBank

MyBank is a mock bank app: a three-layer app with a React frontend, a REST API and a MongoDB Atlas database.
It started as the capstone project for MIT's professional certificate in full-stack development.

## Features
* Create an account, log in and log out (Firebase Authentication)
* Deposit and withdraw, with server-side checks (no overdrafts, valid amounts only)
* Staff accounts can see a list of all accounts, with emails partly hidden
* Responsive design

## Architecture

```
Browser ── CloudFront ── S3 (React build)
   │
   └── API Gateway (HTTP API) ── Lambda (Express) ── MongoDB Atlas
              ▲
   Firebase ID token on every request, verified by the API
```

* `bank_app/`: React frontend (Create React App, React Bootstrap)
* `bank_app_api/`: Express API, run on AWS Lambda through `serverless-http`
* `template.yaml`: AWS SAM template for the whole stack
* `deploy.sh`: builds and deploys everything

## Security
Version 2 fixed the problems of the first version:
* Every API route verifies the Firebase ID token, and each user can only read and change their own account.
* Passwords are handled only by Firebase. They are never sent to the API or stored in MongoDB.
* Data is sent in JSON request bodies, not in URLs.
* The staff-only account list is checked on the server, and it never includes passwords or full emails.
* CORS only allows the app's own website, and API Gateway rate-limits requests.

## API

All routes need an `Authorization: Bearer <Firebase ID token>` header.

| Method | Path | What it does |
|---|---|---|
| POST | `/account` | Create the bank profile for the signed-in user. Body: `{ "name": "...", "role": "customer" or "staff" }` |
| GET | `/account/me` | The signed-in user's account |
| POST | `/account/me/transactions` | Body: `{ "type": "deposit" or "withdraw", "amount": 12.34 }` |
| GET | `/accounts` | Staff only: all accounts, emails masked |

## Run locally

API (needs `bank_app_api/.env` with `MONGO_ATLAS_URI` and `FIREBASE_PROJECT_ID`):

```bash
cd bank_app_api && npm install && npm start
```

Frontend (needs `bank_app/.env` with the `REACT_APP_*` Firebase values and `REACT_APP_API_URL=http://localhost:8000`):

```bash
cd bank_app && npm install && npm run dev
```

Tests (in-memory MongoDB, no accounts needed):

```bash
cd bank_app_api && npm test
```

## Deploy to AWS

1. Install the [AWS CLI](https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html) and the [AWS SAM CLI](https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/install-sam-cli.html), and sign in (`aws configure sso` or `aws login`).
2. In MongoDB Atlas, allow connections from anywhere (Network Access → `0.0.0.0/0`), because Lambda has no fixed IP address.
3. Copy `.env.deploy.example` to `.env.deploy` and fill it in.
4. Run `./deploy.sh`. It prints the website URL when it's done.

The first deploy takes about 5–10 minutes, mostly for CloudFront.
