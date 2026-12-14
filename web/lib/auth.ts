import { betterAuth } from 'better-auth';
import { createAuthMiddleware } from 'better-auth/api';
import { mongodbAdapter } from 'better-auth/adapters/mongodb';
import { nextCookies } from 'better-auth/next-js';
import { bearer, jwt } from 'better-auth/plugins';
import { ObjectId } from 'mongodb';
import { ensureMongoConnected, getMongoClient, getMongoDb } from './mongodb';

const mongoClient = getMongoClient();
const mongoDb = getMongoDb();

const baseURL = process.env.BETTER_AUTH_URL ?? 'http://localhost:3000';

export const auth = betterAuth({
  appName: 'ParcelPro',
  secret: process.env.BETTER_AUTH_SECRET,
  baseURL,
  trustedOrigins: [baseURL],
  database: mongodbAdapter(mongoDb, {
    client: mongoClient,
    usePlural: true,
  }),
  // Runs before every auth endpoint and auth.api call, ahead of any database query.
  hooks: {
    before: createAuthMiddleware(async () => {
      await ensureMongoConnected();
    }),
  },
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
    autoSignIn: true,
  },
  // Google OAuth intentionally skipped for now (button kept in UI)
  session: {
    expiresIn: 60 * 60 * 24 * 7,
    updateAge: 60 * 60 * 24,
    cookieCache: {
      enabled: false,
    },
  },
  // databaseHooks: {
  //   session: {
  //     create: {
  //       // Do not mint sessions for suspended or deactivated accounts. The Express API
  //       // still re-checks the live user on every request, so this is defense in depth.
  //       before: async (session) => {
  //         const userId = String(session.userId);
  //         const ids: unknown[] = [userId];
  //         if (ObjectId.isValid(userId)) {
  //           ids.push(new ObjectId(userId));
  //         }

  //         const user = await getMongoDb()
  //           .collection("users")
  //           .findOne({ _id: { $in: ids } as never });

  //         if (!user || user.status !== "ACTIVE") {
  //           return false;
  //         }
  //       },
  //     },
  //   },
  // },
  user: {
    additionalFields: {
      role: {
        type: 'string',
        required: true,
        defaultValue: 'CUSTOMER',
        input: false,
      },
      status: {
        type: 'string',
        required: true,
        defaultValue: 'ACTIVE',
        input: false,
      },
      branchId: {
        type: 'string',
        required: false,
        defaultValue: null,
        input: false,
      },
      phone: {
        type: 'string',
        required: false,
        defaultValue: null,
        input: true,
      },
    },
  },
  plugins: [
    jwt({
      schema: {
        jwks: {
          modelName: 'jwks',
        },
      },
      jwt: {
        issuer: baseURL,
        audience: baseURL,
        expirationTime: '15m',
        definePayload: ({ user }) => ({
          sub: user.id,
          email: user.email,
          role: user.role,
        }),
      },
    }),
    bearer(),
    nextCookies(),
  ],
});

export type BetterAuthSession = typeof auth.$Infer.Session;
