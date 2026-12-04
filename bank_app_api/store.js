const { DynamoDBClient, ConditionalCheckFailedException } = require('@aws-sdk/client-dynamodb');
const {
    DynamoDBDocumentClient, PutCommand, GetCommand, UpdateCommand, ScanCommand,
} = require('@aws-sdk/lib-dynamodb');

// Users table: partition key "email" (string).
// Item: { email, name, role: "customer" | "staff", balance: number, createdAt: ISO string }
// Passwords are handled by Firebase Authentication and are never stored here.

const PUBLIC = (item) => item && { name: item.name, email: item.email, balance: item.balance, role: item.role };

class NotFoundError extends Error {}
class ConflictError extends Error {}
class InsufficientFundsError extends Error {}

function createStore({ tableName = process.env.TABLE_NAME, client } = {}) {
    if (!tableName) throw new Error('TABLE_NAME is not set');
    const db = DynamoDBDocumentClient.from(client || new DynamoDBClient({
        ...(process.env.DYNAMODB_ENDPOINT && { endpoint: process.env.DYNAMODB_ENDPOINT }),
    }));

    return {
        async create({ email, name, role }) {
            const item = { email, name, role, balance: 0, createdAt: new Date().toISOString() };
            try {
                await db.send(new PutCommand({
                    TableName: tableName,
                    Item: item,
                    ConditionExpression: 'attribute_not_exists(email)',
                }));
            } catch (err) {
                if (err instanceof ConditionalCheckFailedException) throw new ConflictError();
                throw err;
            }
            return PUBLIC(item);
        },

        async get(email) {
            const { Item } = await db.send(new GetCommand({ TableName: tableName, Key: { email } }));
            return PUBLIC(Item) || null;
        },

        // Adds `change` (negative for withdrawals) in one atomic step.
        // Withdrawals only succeed if the balance covers them.
        async addToBalance(email, change) {
            const withdrawing = change < 0;
            try {
                const { Attributes } = await db.send(new UpdateCommand({
                    TableName: tableName,
                    Key: { email },
                    UpdateExpression: 'SET balance = balance + :change',
                    ConditionExpression: withdrawing
                        ? 'attribute_exists(email) AND balance >= :needed'
                        : 'attribute_exists(email)',
                    ExpressionAttributeValues: {
                        ':change': change,
                        ...(withdrawing && { ':needed': -change }),
                    },
                    ReturnValues: 'ALL_NEW',
                    ReturnValuesOnConditionCheckFailure: 'ALL_OLD',
                }));
                return PUBLIC(Attributes);
            } catch (err) {
                if (err instanceof ConditionalCheckFailedException) {
                    // DynamoDB returns the old item only if the account exists
                    // (emulators may not, so look it up when it's missing)
                    const existing = err.Item || (await this.get(email));
                    throw existing ? new InsufficientFundsError() : new NotFoundError();
                }
                throw err;
            }
        },

        // Newest first, at most `limit` accounts. A scan is fine for a demo-sized table.
        async list(limit = 200) {
            const items = [];
            let ExclusiveStartKey;
            do {
                const page = await db.send(new ScanCommand({
                    TableName: tableName,
                    ProjectionExpression: '#n, email, balance, createdAt',
                    ExpressionAttributeNames: { '#n': 'name' },
                    ExclusiveStartKey,
                }));
                items.push(...page.Items);
                ExclusiveStartKey = page.LastEvaluatedKey;
            } while (ExclusiveStartKey && items.length < 1000);
            return items
                .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
                .slice(0, limit)
                .map(({ name, email, balance }) => ({ name, email, balance }));
        },
    };
}

module.exports = { createStore, NotFoundError, ConflictError, InsufficientFundsError };
