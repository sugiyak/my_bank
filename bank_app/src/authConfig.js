import { Amplify } from 'aws-amplify';

// Cognito user pool created by template.yaml. deploy.sh passes these in at build time.
Amplify.configure({
    Auth: {
        Cognito: {
            userPoolId: process.env.REACT_APP_USER_POOL_ID,
            userPoolClientId: process.env.REACT_APP_USER_POOL_CLIENT_ID,
            loginWith: { email: true },
        },
    },
});

// Turns Cognito errors into messages people can act on.
export function authErrorMessage(error) {
    switch (error?.name) {
        case 'UsernameExistsException': return 'An account with this email already exists. Try logging in.';
        case 'NotAuthorizedException':
        case 'UserNotFoundException': return 'Wrong email or password.';
        case 'InvalidPasswordException': return 'Use at least 8 characters, including a lowercase letter and a number.';
        case 'InvalidParameterException': return 'Check that the email address is valid.';
        case 'TooManyRequestsException':
        case 'LimitExceededException': return 'Too many attempts. Please wait a minute and try again.';
        default: return error?.message || 'Something went wrong. Please try again.';
    }
}
