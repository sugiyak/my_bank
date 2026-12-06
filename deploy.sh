#!/usr/bin/env bash
# Deploys MyBank to AWS with one command: the Cognito user pool, DynamoDB table and
# Lambda API (via AWS SAM), then the React app to S3 + CloudFront.
#
# Needs: AWS CLI + AWS SAM CLI signed in to your account, and Node.js 20+.
# Optional: a .env.deploy file to pick the region or stack name (see .env.deploy.example).
set -euo pipefail
export SAM_CLI_TELEMETRY=0
cd "$(dirname "$0")"

if [ -f .env.deploy ]; then set -a; source .env.deploy; set +a; fi
STACK="${STACK_NAME:-mybank}"
REGION="${AWS_REGION:-us-west-2}"

echo "==> Deploying the backend (stack: $STACK, region: $REGION)"
sam build
sam deploy \
  --stack-name "$STACK" \
  --region "$REGION" \
  --resolve-s3 \
  --capabilities CAPABILITY_IAM \
  --no-confirm-changeset \
  --no-fail-on-empty-changeset

output() {
  aws cloudformation describe-stacks --stack-name "$STACK" --region "$REGION" \
    --query "Stacks[0].Outputs[?OutputKey=='$1'].OutputValue" --output text
}
API_URL="$(output ApiUrl)"
SITE_URL="$(output SiteUrl)"
BUCKET="$(output SiteBucketName)"
DISTRIBUTION="$(output DistributionId)"
USER_POOL_ID="$(output UserPoolId)"
USER_POOL_CLIENT_ID="$(output UserPoolClientId)"

echo "==> Building the frontend"
(
  cd bank_app
  npm ci --no-audit --no-fund
  REACT_APP_API_URL="$API_URL" \
  REACT_APP_USER_POOL_ID="$USER_POOL_ID" \
  REACT_APP_USER_POOL_CLIENT_ID="$USER_POOL_CLIENT_ID" \
  npm run build
)

echo "==> Uploading the frontend to s3://$BUCKET"
aws s3 sync bank_app/build "s3://$BUCKET" --delete --region "$REGION" \
  --cache-control "public,max-age=31536000,immutable" --exclude index.html
aws s3 cp bank_app/build/index.html "s3://$BUCKET/index.html" --region "$REGION" \
  --cache-control "no-cache"
aws cloudfront create-invalidation --distribution-id "$DISTRIBUTION" --paths "/index.html" >/dev/null

echo
echo "Done."
echo "  Website: $SITE_URL"
echo "  API:     $API_URL"
