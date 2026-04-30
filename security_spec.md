# Security Specification for Atacadinho Ofertas

## Data Invariants
- A product must have a non-empty name.
- A product must have a price (string format).
- A product must have an image URL.
- A product must have a numeric order.
- Only authenticated admins can write to the `products` collection.

## Dirty Dozen Payloads (to be rejected)
1. Creating a product without a name.
2. Creating a product with a very long name (> 255 chars).
3. Creating a product with a negative order.
4. Anonymous user attempting to create a product.
5. Authenticated non-admin user attempting to delete a product.
6. Updating `updatedAt` with a client-side timestamp instead of `request.time`.
7. Injecting a "ghost field" like `isVerified: true` into a product document.
8. Using an invalid ID (poisoned ID) for a product document.
9. Modifying `order` to be a string instead of a number.
10. Blanket read without query limits/filtering (if implemented).
11. Bypassing validation by using `update` without all required fields (if strict creation is bypassed).
12. Setting `ownerId` to someone else (if ownership was used).

## Test Runner
(Tests would be in `firestore.rules.test.ts`)
