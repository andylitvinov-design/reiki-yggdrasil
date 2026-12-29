import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync("src/pages/profile-lite/ProfileLiteServicesModule.jsx", "utf8");
assert.match(source, /clientDirectory\.find\(\(client\) => client\.key === selectedClientKey\)/,
  "Selection must bind to the exact key in the current directory");
assert.doesNotMatch(source, /selectedClient \|\| clientDirectory\[0\]/,
  "An unresolved selection cannot substitute another client");
assert.match(source, /const visibleClients = isAllClientsSelected \? clientDirectory : effectiveSelectedClient \? \[effectiveSelectedClient\] : \[\]/,
  "Only explicit All clients can render all client materials");
assert.match(source, /missingSelectedClient &&[\s\S]*Выбранный клиент больше не найден/,
  "An unresolved selection must show a clear recovery prompt");
console.log("profileLiteClientSelectionContract: all assertions passed.");
