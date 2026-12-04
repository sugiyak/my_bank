#!/usr/bin/env bash
# Deploys MyBank to AWS: the API to Lambda (via AWS SAM) and the React app to S3 + CloudFront.
#
# Needs: AWS CLI + AWS SAM CLI signed in to your account, Node.js 20+,
#        and a .env.deploy file next to this script (see .env.deploy.example).
set -euo pipefail
export SAM_CLI_TELEMETRY=0
cd "$(dirname "$0")"

if [ ! -f .env.deploy ]; then
  echo "Missing .env.deploy - copy .env.deploy.example and fill it in." >&2
  exit 1
fi
set -a; source .env.deploy; set +a

STACK="${STACK_NAME:-mybank}"
REGION="${AWS_REGION:-us-east-1}"

echo "==> Deploying the API (stack: $STACK, region: $REGION)"
sam build
sam deploy \
  --stack-name "$STACK" \
  --region "$REGION" \
  --resolve-s3 \
  --capabilities CAPABILITY_IAM \
  --no-confirm-changeset \
  --no-fail-on-empty-changeset \
  --parameter-overrides "MongoUri=${MONGO_ATLAS_URI}" "FirebaseProjectId=${REACT_APP_projectId}"

output() {
  aws cloudformation describe-stacks --stack-name "$STACK" --region "$REGION" \
    --query "Stacks[0].Outputs[?OutputKey=='$1'].OutputValue" --output text
}
API_URL="$(output ApiUrl)"
SITE_URL="$(output SiteUrl)"
BUCKET="$(output SiteBucketName)"
DISTRIBUTION="$(output DistributionId)"

echo "==> Building the frontend against $API_URL"
(cd bank_app && npm ci --no-audit --no-fund && REACT_APP_API_URL="$API_URL" npm run build)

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
