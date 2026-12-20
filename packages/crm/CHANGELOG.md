# @eolent/crm

## Unreleased

### Added

- The package, with the typed client of the backend module (`createCrmClient`), generated from the golden OpenAPI description of eolent-crm-dotnet, and the messages of the screens (`crmMessages`, English and Czech).
- The leads screens (`LeadsPage`, `crmModule`): the list with status, source and unassigned filters and search, a new lead, the lead record with edit, moves between statuses, disqualify with a reason, convert (person, company and deal), merge, erasure, tags, score with its entries, and the status history. Removing a tag is not offered yet: the backend description does not declare the `label` parameter of that operation.
