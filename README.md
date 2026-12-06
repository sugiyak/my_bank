# MyBank

**[Try it live](https://dbsdxg89ch67x.cloudfront.net)**

MyBank is a mock bank app: a three-layer app with a React frontend, a REST API and a database, running serverless on AWS.
It started as a MERN-stack capstone project for MIT's professional certificate in full-stack development, and was later rebuilt on serverless AWS: Cognito, Lambda, DynamoDB, S3 and CloudFront.

## Features
* Create an account, log in and log out (Amazon Cognito)
* Deposit and withdraw, with server-side checks (no overdrafts, valid amounts only, safe against simultaneous requests)
* Staff accounts can see a list of all accounts, with emails partly hidden
* Responsive design

## Architecture

```
Browser ── CloudFront ── S3 (React build)
   │
   ├── Cognito user pool (sign-up / sign-in)
   │
   └── API Gateway (HTTP API) ── Lambda (Express) ── DynamoDB
              ▲
   Cognito ID token on every request, verified by the API
```

* `bank_app/`: React frontend (Create React App, React Bootstrap)
* `bank_app_api/`: Express API, run on AWS Lambda through `serverless-http`
* `template.yaml`: AWS SAM template for the whole stack (user pool, table, API, website)
* `deploy.sh`: builds and deploys everything

## Security
Version 2 fixed the problems of the first version:
* Every API route verifies the Cognito ID token (signature, expiry, issuer and app client), and each user can only read and change their own account.
* Passwords are handled only by Cognito. They are never sent to the API or stored in the database.
* The API reaches DynamoDB through its IAM role, limited to its own table, so there is no database password to leak.
* Data is sent in JSON request bodies, not in URLs.
* The staff-only account list is checked on the server, and it never includes passwords or full emails.
* CORS only allows the app's own website, and API Gateway rate-limits requests.

## API

All routes need an `Authorization: Bearer <Cognito ID token>` header.

| Method | Path | What it does |
|---|---|---|
| POST | `/account` | Create the bank profile for the signed-in user. Body: `{ "name": "...", "role": "customer" or "staff" }` |
| GET | `/account/me` | The signed-in user's account |
| POST | `/account/me/transactions` | Body: `{ "type": "deposit" or "withdraw", "amount": 12.34 }` |
| GET | `/accounts` | Staff only: all accounts, emails masked |

## Run locally

Deploy once first, then use the stack outputs. API (needs `bank_app_api/.env` with `USER_POOL_ID`, `USER_POOL_CLIENT_ID` and `TABLE_NAME`, plus AWS credentials for that table):

```bash
cd bank_app_api && npm install && npm start
```

Frontend (needs `bank_app/.env` with `REACT_APP_USER_POOL_ID`, `REACT_APP_USER_POOL_CLIENT_ID` and `REACT_APP_API_URL=http://localhost:8000`):

```bash
cd bank_app && npm install && npm run dev
```

Tests (local DynamoDB emulator, no accounts needed):

```bash
cd bank_app_api && npm test
```

## Deploy to AWS

1. Install the [AWS CLI](https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html) and the [AWS SAM CLI](https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/install-sam-cli.html), and sign in (`aws configure sso` or `aws login`).
2. Run `./deploy.sh`. It creates the user pool, the DynamoDB table, the API and the website, and prints the website URL.
   It deploys to `us-west-2` (Oregon). To use another region, copy `.env.deploy.example` to `.env.deploy` and edit it first.

New sign-ups are confirmed automatically (a small Cognito pre-sign-up Lambda), so the demo needs no email codes.

To remove everything later: empty the site bucket, then `sam delete --stack-name mybank`.

The first deploy takes about 5–10 minutes, mostly for CloudFront.
