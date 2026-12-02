# Mock data

- `vehicles.js`: makes, models, supported year ranges and the **fit-changing options** (fuel, drivetrain, seating, cab, doors).
  Anything not listed here is treated as "not covered yet" and offers the email request form.
- `products.js`: sample products. `bodies` and `requires` decide which ones appear for a given vehicle and options.

Year ranges are `[from, to]` inclusive. An option's own `years` restricts it to the years where it matters,
for example Hyundai Tucson only asks about gas or hybrid from 2022.
