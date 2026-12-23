# Plan — Shared water bill preview

**Status** Proposed · [Specification](spec.md) · [Tasks](tasks.md)

## Scope

Implement a private, read-only preview for the examples in US1 and US2. Use a single Go use case. Do not post a charge or change a lease. Partial periods and allocation of leftover cents remain open in the specification.

## Hexagonal design

| Boundary | Responsibility |
| --- | --- |
| React private view | Collect a property, period, total and selected units. Render the returned shares or a validation message. Clear stale amounts when inputs change. |
| Go inbound HTTP adapter | Translate the request into a preview command. Return only the fields needed by the private view. |
| Go application port | Expose the preview use case. Check that selected units belong to the property and call the allocation rule. |
| Go domain | Count distinct participants, validate a nonempty selection and compute exact equal shares in integer minor units. Return an unresolved result if equal shares would lose a cent. |
| Go outbound port | Read the property's units. Use an in-memory implementation for tests and a PostgreSQL adapter for the unit registry when available. |

Only the administrator can prepare a shared bill preview. The private API checks the
administrator session on each request before returning any billing information. A unit
account cannot enter this workflow even if the unit participates in the split.
Keep access checks outside the allocation rule. See the [access specification](../002-identity-access/spec.md).

The domain imports neither transport nor persistence packages. The public catalog has no entry point to this use case. The preview requires no write port.

## Verification and dependencies

Start with table-driven tests for the amounts and recipient identities in A–C. Exercise selection changes and clearing the selection through the private view. Test membership with units from two fictional properties. Confirm that a preview never persists charges.

The application skeleton, private access and property registry are future dependencies for connecting the view to real records. The rule can be tested independently. Define the partial-period and residual-cent policies before expanding beyond the draft scope.
