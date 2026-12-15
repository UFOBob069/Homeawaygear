import { initializeApp, getApps, cert } from "firebase-admin/app";
import { getFirestore, Firestore } from "firebase-admin/firestore";
import { getAuth } from "firebase-admin/auth";
import { GoogleAuth, IdentityPoolClient } from "google-auth-library";
import { getVercelOidcToken } from "@vercel/oidc";

const production =
  process.env.VERCEL_ENV === "production" &&
  process.env.VERCEL_PROJECT_ID === "prj_VWmzSEHpOkOySwPf51uHVjgGKnL7";
const projectId =
  process.env.FIREBASE_ADMIN_PROJECT_ID ||
  (production ? "homeawaygear" : undefined);
export const hasDatabase = !!projectId;
function admin() {
  if (!projectId) throw new Error("Firebase Admin is not configured");
  return (
    getApps()[0] ||
    initializeApp({
      projectId,
      ...(process.env.FIREBASE_ADMIN_PRIVATE_KEY && {
        credential: cert({
          projectId,
          clientEmail: process.env.FIREBASE_ADMIN_CLIENT_EMAIL,
          privateKey: process.env.FIREBASE_ADMIN_PRIVATE_KEY.replace(
            /\\n/g,
            "\n",
          ),
        }),
      }),
    })
  );
}
export const getAdminAuth = () => getAuth(admin());
let db: Firestore;
export function getAdminDb() {
  if (db) return db;
  if (!production || process.env.FIREBASE_ADMIN_PRIVATE_KEY)
    return (db = getFirestore(admin()));
  // Only the production project can exchange its short-lived identity for Firestore access.
  const authClient = new IdentityPoolClient({
    audience:
      "//iam.googleapis.com/projects/246603274295/locations/global/workloadIdentityPools/vercel/providers/homeawaygear-production",
    subject_token_type: "urn:ietf:params:oauth:token-type:jwt",
    token_url: "https://sts.googleapis.com/v1/token",
    service_account_impersonation_url:
      "https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/homeawaygear-server@homeawaygear.iam.gserviceaccount.com:generateAccessToken",
    subject_token_supplier: { getSubjectToken: () => getVercelOidcToken() },
    scopes: ["https://www.googleapis.com/auth/datastore"],
  });
  return (db = new Firestore({
    projectId,
    auth: new GoogleAuth({ authClient, projectId }),
    preferRest: true,
  }));
}
