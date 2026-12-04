# Business justification: constrained RBAC role assignments for POC deployments

## Request

Allow members of **Azure - Sales Service Delivery - Contributor** to assign a limited set of data-access roles to workload identities in the POC/demo subscription.

## Business justification

Our team builds POCs and demos that show customers how to deploy Azure workloads securely. Microsoft recommends using managed identities with Azure RBAC instead of shared keys or embedding secrets in application configuration.

Following that recommendation requires assigning data-access roles to each workload's managed identity during deployment. For this Azure Functions example, the identity needs:

- **Storage Blob Data Owner** on the Function App's storage account.
- **Key Vault Secrets User** on the Key Vault that holds application secrets.

The current Contributor role does not include `Microsoft.Authorization/roleAssignments/write`, so deployments that create these assignments fail. The alternatives are less secure:

- Enable shared-key access to storage and put account keys in connection strings.
- Put application secrets directly in Function App settings instead of Key Vault.

These approaches go against the security practices we want the demos to demonstrate, and may conflict with policies that disable shared-key access.

## Risk and mitigation

This subscription is used for POCs and demos, not production workloads or customer data. The requested permission can be constrained with an Azure RBAC role-assignment condition:

- Assign **Role Based Access Control Administrator** to the group behind **Azure - Sales Service Delivery - Contributor**, in addition to its current Contributor access.
- Permit assignment and removal of only the two data-access roles listed above.
- Restrict the target principal type to **ServicePrincipal**. Managed identities are service principals, so users cannot assign these roles to themselves, other users, or groups.
- Scope the assignment to the POC/demo subscription, or to individual POC resource groups if that is operationally practical.
- Prefer a PIM-eligible assignment with time limits and approval, where available.

With the condition in place, members cannot use this permission to assign Owner, User Access Administrator, or RBAC Administrator. The condition also limits which role assignments they can remove.

**Remaining risk:** `ServicePrincipal` includes app registrations as well as managed identities. The condition cannot distinguish managed identities from other service principals. A user who can control an app registration could grant it one of the permitted data-access roles within the assignment's scope. The service principal may also be created during deployment, so its ID may not be known in advance. Consider limiting app registration creation in the tenant and periodically reviewing role assignments.

Given the non-production scope, the limited roles, and these controls, this is a reasonable tradeoff. It enables identity-based access and Key Vault while avoiding shared keys and secrets in app settings.

## Suggested implementation

Assign **Role Based Access Control Administrator** (`f58310d9-a9f6-439a-9e8d-f62e7b41a168`) to the group behind **Azure - Sales Service Delivery - Contributor**. Use the POC/demo subscription as the scope, or individual POC resource groups. Prefer a PIM-eligible assignment if available.

Apply this condition (version `2.0`) to the role assignment, or configure the equivalent in the Azure portal using the **Constrain roles and principal types** condition template:

```text
(
 (!(ActionMatches{'Microsoft.Authorization/roleAssignments/write'}))
 OR
 (
  @Request[Microsoft.Authorization/roleAssignments:RoleDefinitionId] ForAnyOfAnyValues:GuidEquals {b7e6dc6d-f1e8-4753-8033-0f276bb0955b, 4633458b-17de-408a-b874-0445c86b69e6}
  AND
  @Request[Microsoft.Authorization/roleAssignments:PrincipalType] ForAnyOfAnyValues:StringEqualsIgnoreCase {'ServicePrincipal'}
 )
)
AND
(
 (!(ActionMatches{'Microsoft.Authorization/roleAssignments/delete'}))
 OR
 (
  @Resource[Microsoft.Authorization/roleAssignments:RoleDefinitionId] ForAnyOfAnyValues:GuidEquals {b7e6dc6d-f1e8-4753-8033-0f276bb0955b, 4633458b-17de-408a-b874-0445c86b69e6}
  AND
  @Resource[Microsoft.Authorization/roleAssignments:PrincipalType] ForAnyOfAnyValues:StringEqualsIgnoreCase {'ServicePrincipal'}
 )
)
```

The role definition IDs are **Storage Blob Data Owner** (`b7e6dc6d-f1e8-4753-8033-0f276bb0955b`) and **Key Vault Secrets User** (`4633458b-17de-408a-b874-0445c86b69e6`). Additional data-access roles can be considered separately if future demos require them.

## References

- [Delegate role assignment management with conditions](https://learn.microsoft.com/azure/role-based-access-control/delegate-role-assignments-overview)
- [Examples of delegation conditions](https://learn.microsoft.com/azure/role-based-access-control/delegate-role-assignments-examples)
- [Azure Functions identity-based connections](https://learn.microsoft.com/azure/azure-functions/functions-reference#configure-an-identity-based-connection)
- [Key Vault references for App Service and Functions](https://learn.microsoft.com/azure/app-service/app-service-key-vault-references)
