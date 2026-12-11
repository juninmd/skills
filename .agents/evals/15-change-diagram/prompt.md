---
max_turns: 8
timeout_seconds: 150
allowed_tools: [Skill]
runs: 3
---
Review this diff before it merges. It changes how an order moves from checkout to payment.

```diff
--- a/src/checkout.ts
+++ b/src/checkout.ts
@@ -10,6 +10,12 @@ export async function checkout(cart: Cart) {
-  const order = await orders.create(cart);
-  await payments.charge(order);
+  const order = await orders.create(cart);
+  const reserved = await inventory.reserve(order.items);
+  if (!reserved) {
+    await orders.cancel(order.id);
+    return { status: "out_of_stock" };
+  }
+  await payments.charge(order);
   await mailer.sendReceipt(order);
   return { status: "ok" };
 }
```
