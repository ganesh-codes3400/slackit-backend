// import { initializeApp, cert, getApps } from "firebase-admin/app";
// import { getMessaging } from "firebase-admin/messaging";
// import fs from "node:fs";

// const serviceAccount = JSON.parse(
//   fs.readFileSync("/etc/secrets/firebase-service-account.json", "utf8")
// );

// if (!getApps().length) {
//   initializeApp({
//     credential: cert({
//       projectId: serviceAccount.project_id,
//       clientEmail: serviceAccount.client_email,
//       privateKey: serviceAccount.private_key.replace(/\\n/g, "\n"),
//     }),
//   });

//   console.log("Firebase Admin Initialized");
// }

// export default getMessaging();

import { initializeApp, cert, getApps } from "firebase-admin/app";
import { getMessaging } from "firebase-admin/messaging";
import fs from "node:fs";

const isProduction = process.env.NODE_ENV === "production";

const serviceAccountPath = isProduction
  ? "/etc/secrets/firebase-service-account.json"
  : "./src/credentials/firebase-service-account.json";

const serviceAccount = JSON.parse(
  fs.readFileSync(serviceAccountPath, "utf8")
);

if (!getApps().length) {
  initializeApp({
    credential: cert({
      projectId: serviceAccount.project_id,
      clientEmail: serviceAccount.client_email,
      privateKey: serviceAccount.private_key.replace(/\\n/g, "\n"),
    }),
  });

  console.log("Firebase Admin Initialized");
}

export default getMessaging();