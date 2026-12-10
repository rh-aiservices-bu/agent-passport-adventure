# Project Context — An Agent and the Very Important Passport

> This file records the origin, intent, and conceptual design of this project so that
> AI tools (and new contributors) can understand *why* it exists and *what it is trying to teach*.
> The shipped artifact is `index.html`, a single-file interactive explainer.

## What this project is

An interactive, story-driven explainer that uses an **analogy** to teach how
**SPIFFE/SPIRE**, an **IdP such as Keycloak**, and an **MCP server (or its gateway)**
work together to control access from an **AI agent** to **MCP servers** — where the
agent acts **on behalf of a human user**.

**Core message / title:**
> "The agent needs its own badge — and permission to act for you."

**The one distinction to remember:**

| Component | Question it answers |
|---|---|
| **SPIFFE / SPIRE** | *Which software* is making this request? |
| **Keycloak (IdP)** | *Which user* is it acting for, and *what authority* has been granted? |
| **MCP server / gateway** | May *this particular agent* perform *this particular action* for *that user*? |

## The analogy: a staff badge and a signed work order

An AI agent is asked: *"Go to the Customer Records department and
retrieve the renewal information for this customer."* The agent needs two things:

1. **Its own staff badge** — the company has a standard for verifiable staff identities
   (**SPIFFE**). A security office checks that the agent qualifies, then issues and renews
   the badge (**SPIRE**). The badge *identifies* the agent; separate access policies decide
   *which departments* the agent may enter.
2. **A signed, limited work order** for the request — issued by the identity/authorization
   office (**Keycloak**). It means: *"The agent may retrieve customer renewal information from
   Customer Records on Philip's behalf, within Philip's permissions, until this expires."*
   This represents an **OAuth access token** scoped for the intended MCP server, carrying
   user + permission context (obtainable via **token exchange**).

At each department, a **security desk** (the MCP server's authorization logic, a trusted
gateway, or both) checks:
- Is this really the agent?
- Is the agent allowed into this department?
- Is the work order valid for this department and activity?
- Is the *user* (Philip) allowed to access these particular records?
- Does the work order actually belong to the agent presenting it?

The request succeeds **only when all applicable checks pass**. SPIFFE/SPIRE supply
identity; the enforcement component applies the access rules.

## Analogy → architecture mapping

| In the analogy | In the architecture | What it establishes |
|---|---|---|
| The assistant | AI agent runtime (MCP **client**) | The software carrying out the task |
| Standard for staff badges | **SPIFFE** | How workload identities + credentials are represented |
| Security office issuing badges | **SPIRE** | Which workload qualifies for which identity |
| Identifier on the badge | **SPIFFE ID** | e.g. `spiffe://company.example/agents/<agent>` |
| The verifiable badge | **SVID** | Proof of the workload identity (X.509-SVID for mTLS, or JWT-SVID) |
| Human identity/authorization office | **Keycloak** | User authN + access-token issuance |
| Limited work order | User-context **OAuth access token** | Authority for an intended recipient + permitted activities |
| Department | **MCP server** | A particular protected service |
| Services offered by the department | **MCP tools** | Actions (read a customer, update a ticket) |
| Department security desk | **Authorization enforcement point** | Whether this request may proceed |

Key nuance: the **SPIFFE ID** is the *name*; the **SVID** is *verifiable evidence* of that name.

## The two independent access restrictions (the crux)

> An agent may perform only actions permitted by **its own restrictions**, the **user's
> permissions**, the **delegated authorization**, and the **receiving service's policy**.

**Effective permission = agent allowance ∩ user allowance ∩ delegated scope ∩ resource policy**

This intersection is a *policy you must implement*; wiring SPIRE to Keycloak does not
create it automatically.

Worked example — the agent may use CRM + Engineering MCP; Philip is entitled to CRM + Payroll;
the current grant allows reading CRM:

| Request | Outcome | Why |
|---|---|---|
| The agent reads a CRM record Philip may view | **Allow** | Agent, user, grant, and record policy all permit it |
| The agent accesses Payroll for Philip | **Deny** | Payroll is outside the agent's allowed servers |
| The agent reads a CRM record Philip cannot view | **Deny** | User lacks permission for that record |
| The agent updates a CRM record with a read-only grant | **Deny** | Grant does not permit updates |
| The agent presents its CRM token to Engineering MCP | **Deny** | Token was issued for a different recipient (audience) |
| The agent calls a user-protected tool with no user authorization | **Deny** | Workload identity alone is insufficient |

The two most memorable lines:
- *"Even if Philip can access Payroll, the agent cannot go there unless the agent is approved for Payroll."*
- *"Even if the agent can visit Customer Records, it can retrieve only records Philip is allowed to access."*

## Reference architecture (remote MCP over HTTP; MCP OAuth spec)

The protected MCP server acts as an **OAuth resource server**; the MCP client makes
requests on behalf of the resource owner.

1. **Establish the agent's workload identity** — SPIRE attests the running workload and
   issues its SVID (e.g. `spiffe://company.example/ns/agents/sa/<agent>`). This identifies
   the *deployed workload*, not the current human. (The SPIRE **Agent** is infrastructure,
   distinct from the AI agent.)
2. **Establish the user context** — Philip signs in via Keycloak (OAuth/OIDC). The call to
   MCP must carry an **access token for the MCP resource** — *not* an OIDC ID token.
3. **Obtain authority for the target MCP server** — if the agent holds a user access token for
   its own backend, it uses **token exchange** to request a token scoped for the downstream
   MCP service. Desired token context:

   | Property | Illustrative value |
   |---|---|
   | User | Philip's stable user id |
   | Requesting OAuth client | `agent-client` |
   | Intended recipient (audience) | `crm-mcp` |
   | Permitted activity (scope) | `crm.read` |
   | Validity | short, configured lifetime |

   Scope names are application-defined; policy must give them concrete meaning.
4. **Present workload identity + user token** — The agent connects with **mTLS** backed by its
   X.509-SVID and sends the MCP access token in the HTTP `Authorization` header. Enforcement checks:
   - The authenticated SPIFFE identity may access this MCP server.
   - The token has a trusted issuer, valid signature, valid lifetime, and correct audience.
   - The authenticated workload matches the expected OAuth client / actor.
   - The requested tool, operation, and data are allowed for the user and grant.

   *Keycloak issues the authority; the gateway and server enforce it on the request.*

## SPIFFE → Keycloak (authenticating the OAuth client)

Two useful places for workload identity: (a) agent → MCP enforcement point, and
(b) agent → Keycloak, to authenticate the OAuth client requesting tokens.

Upstream Keycloak documents **native SPIFFE JWT-SVID client authentication**: configure a
SPIFFE provider and bind the workload's SPIFFE ID to the OAuth client via federated client
authentication. **(Documented as Preview, disabled by default — verify the exact upstream /
Red Hat build version before presenting it as production-supported.)**

For a token exchange using that integration, keep these inputs distinct:

| Input | Purpose |
|---|---|
| `client_assertion` = JWT-SVID (audience: Keycloak) | Authenticates the agent as the OAuth client |
| `subject_token` = user access token | Supplies Philip's user context |
| `audience` = configured CRM target | Selects the intended downstream recipient |
| `scope` = requested permissions | Requests the permitted activities |

The JWT-SVID authenticates the *client*; it does **not** become Philip's user token.

## Technical accuracy guardrails (details that keep the analogy honest)

- **The work order must belong to the presenting agent.** Don't accept any valid workload
  identity next to any valid user token. Associate SPIFFE identity ↔ OAuth client and require
  the request context to match. Plain mTLS + bearer token is *not* cryptographic binding;
  certificate-bound access tokens are a separate OAuth mTLS mechanism where supported.
- **Token exchange needs deliberate constraints.** Keycloak's standard exchange can request
  extra scopes/audiences by default; configure permissions deliberately. The documented
  `downscope-assertion-grant-enforcer` can restrict exchanged scopes to those already granted.
- **"Acting for a user" vs explicit delegation.** For concepts, "the agent acting on Philip's
  behalf" is fine. For protocol detail, distinguish a user-context token from explicit actor
  tracking: RFC 8693 defines an `act` claim (acting party) while `sub` identifies the user.
  Keycloak documents `may_act`/`act` delegation as a separate Preview feature; its actor token
  is a Keycloak access token, not a raw SVID.
- **Each department needs its own recipient check.** Use an audience that uniquely identifies
  each MCP server — a CRM token must not work at Payroll. MCP clients send a `resource`
  parameter; Keycloak's token-exchange docs currently list it as unsupported, so configure and
  verify the actual token audience explicitly. If an MCP server then calls a business API, that
  hop needs its own appropriately issued token — don't pass the incoming MCP token through.
- **Entering a department ≠ authorizing every activity.** Enforce at three levels:

  | Level | Example decision |
  |---|---|
  | Server | May the agent call CRM MCP? |
  | Tool / action | May this request invoke `update_customer`? |
  | Data / resource | May Philip update customer account 123? |

  Enforce broad agent→server restrictions at a trusted gateway/boundary; keep business
  permission checks close to the MCP tools and data. Protect the server against paths that
  bypass the gateway.

## Presentation guidance

Keep the main slide to **badge, work order, department security desk**. Put implementation
detail in speaker notes. Use the **Payroll denial** to demonstrate the essential rule:

> "The agent has its own limits, Philip has his own permissions, and every request must satisfy both."

---

*Source: original design brief that initiated this project. Preserved here as the canonical
intent behind `index.html`.*
