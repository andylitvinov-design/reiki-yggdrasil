import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync("src/pages/ProfileLitePage.jsx", "utf8");
assert.match(source, /claimed\.status !== "claimed" \|\| claimed\.client_profile_id !== profile\.id/,
  "Invitation success requires a claimed receipt for the current profile");
assert.match(source, /claimed\.client_profile_id !== profile\.id[\s\S]*throw new Error\([\s\S]*localStorage\.removeItem\(PENDING_CLIENT_INVITE_KEY\)/,
  "Do not drop the token before a positive, profile-bound receipt");
assert.match(source, /url\.searchParams\.delete\("invite"\)/,
  "Remove only the consumed invite query parameter");
assert.match(source, /setClientInviteReceipt\(\{ profileId: profile\.id, orderId: claimed\.service_order_id \|\| "" \}\)/);
assert.match(source, /\[clientInviteReceipt, profile\?\.id, session\]/,
  "Confirmed claim must invalidate earlier order reads");
assert.match(source, /clientInviteReceipt\.orderId[\s\S]*order\.id === clientInviteReceipt\.orderId[\s\S]*доступ к связанному заказу ещё не подтверждён/,
  "An accepted invite does not prove the associated order can be read");
console.log("profileLiteClientInviteReceiptContract: all assertions passed.");
