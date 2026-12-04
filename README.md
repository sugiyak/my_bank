# MyBank

MyBank is a mock bank app: a three-layer app with a React frontend, a REST API and a database, running serverless on AWS.
It started as a MERN-stack capstone project for MIT's professional certificate in full-stack development, and was later moved to AWS Lambda and DynamoDB.

## Features
* Create an account, log in and log out (Firebase Authentication)
* Deposit and withdraw, with server-side checks (no overdrafts, valid amounts only, safe against simultaneous requests)
* Staff accounts can see a list of all accounts, with emails partly hidden
* Responsive design

## Architecture

```
Browser ── CloudFront ── S3 (React build)
   │
   └── API Gateway (HTTP API) ── Lambda (Express) ── DynamoDB
              ▲
   Firebase ID token on every request, verified by the API
```

* `bank_app/`: React frontend (Create React App, React Bootstrap)
* `bank_app_api/`: Express API, run on AWS Lambda through `serverless-http`
* `template.yaml`: AWS SAM template for the whole stack (table, API, website)
* `deploy.sh`: builds and deploys everything

## Security
Version 2 fixed the problems of the first version:
* Every API route verifies the Firebase ID token, and each user can only read and change their own account.
* Passwords are handled only by Firebase. They are never sent to the API or stored in the database.
* The API reaches DynamoDB through its IAM role, limited to its own table, so there is no database password to leak.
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

API (needs `bank_app_api/.env` with `FIREBASE_PROJECT_ID` and `TABLE_NAME`, and AWS credentials for that table; or set `DYNAMODB_ENDPOINT` to use a local emulator):

```bash
cd bank_app_api && npm install && npm start
```

Frontend (needs `bank_app/.env` with the `REACT_APP_*` Firebase values and `REACT_APP_API_URL=http://localhost:8000`):

```bash
cd bank_app && npm install && npm run dev
```

Tests (local DynamoDB emulator, no accounts needed):

```bash
cd bank_app_api && npm test
```

## Deploy to AWS

1. Install the [AWS CLI](https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html) and the [AWS SAM CLI](https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/install-sam-cli.html), and sign in (`aws configure sso` or `aws login`).
2. Copy `.env.deploy.example` to `.env.deploy` and fill in the Firebase web app values.
3. Run `./deploy.sh`. It creates the DynamoDB table, the API and the website, and prints the website URL.

To remove everything later: empty the site bucket, then `sam delete --stack-name mybank`.

The first deploy takes about 5–10 minutes, mostly for CloudFront.
