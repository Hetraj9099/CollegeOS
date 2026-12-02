import { generateVAPIDKeys } from "web-push";

const keys = generateVAPIDKeys();
console.log("Add these environment variables to the backend service:");
console.log(`VAPID_PUBLIC_KEY=${keys.publicKey}`);
console.log(`VAPID_PRIVATE_KEY=${keys.privateKey}`);
console.log("VAPID_SUBJECT=mailto:your-email@example.com");
