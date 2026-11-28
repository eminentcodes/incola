# Build Privacy-First Apps on Midnight (Akindo)

**Product: Incola.** Prove you're local. Keep your address private.

## Event

Checked November 27, 2026. [Event and rules summary](https://app.akindo.io/wave-hacks/jaMZjqPOBsLXvjdG) · [Live wave schedule](https://api.akindo.io/public/wave-hacks/jaMZjqPOBsLXvjdG/waves) · [Organizer Discord](https://discord.gg/SUZNRF6fu).

- Wave 3 opened November 3 at 03:30 UTC according to the live schedule. Submission cutoff: November 30 at 15:00 UTC / 16:00 WAT. Judging cutoff: December 15 at 15:00 UTC.
- The embedded rules summary instead gives November 16 as the submission cutoff. The [binding rules PDF](https://drive.google.com/file/d/1YKXtsw5nghcEBEW0BFrLn-U34AfH_MF4/view?usp=sharing) required sign-in. Confirm the cutoff and first-time Wave 3 entry with the organizers.
- Wave 3 pool: 5,000 USDT. Akindo allocates grants proportionally by points. Wave 1 listed 159 submissions and seven grants. Wave 2 listed 104 submissions and five equal grants, including Tell, a first-time Wave 2 entry.
- The brief lists an open category and requires meaningful Midnight functionality newly developed or materially extended during the wave. Submit a public GitHub repo with the `midnightntwrk` label, a README with evaluation steps, a deck, a demo or video pitch, and a progress summary. Publish the submitted Midnight code under Apache 2.0. Every entrant must register individually, and an entrant submits personally.
- **A successfully compiling Compact contract is mandatory.** The brief links to Midnight's [local development kit](https://github.com/midnightntwrk/midnight-local-dev). Confirm if a local-only demo qualifies; aim for a real network transaction.

## Judging

Quoted from [Akindo's criteria](https://api.akindo.io/public/wave-hacks/jaMZjqPOBsLXvjdG):

- **Engineering & Implementation (40%):** “Evaluates whether the Compact contract compiles, includes private state management, and demonstrates understanding of Midnight's dual-ledger model. The repository should be well-organized with a clear README. We encourage participants to tag their repos with relevant Midnight topics and include ecosystem attribution.”
- **Quality Assurance & Reliability (15%):** “Evaluates the presence of simulation and test files, whether test cases pass, and overall product stability under basic use.”
- **Product & Vision (15%):** “Evaluates the soundness of the idea, its connection to Midnight's core capabilities, and whether the scope and roadmap are realistic.”
- **User Experience & Design (15%):** “Evaluates whether the frontend is intuitive, behaves as expected, and connects to the contract for a functional end-to-end experience.”
- **Communication (10%):** “Evaluates the clarity and structure of the video presentation and slide deck.”
- **Business Development & Viability (5%):** “Evaluates target audience awareness, market potential, and adoption path.”

## Field Scan

Checked the 48 projects publicly listed November 27 ([page 1](https://api.akindo.io/public/wave-hacks/jaMZjqPOBsLXvjdG/waves/3PmLlGnMksMAqZBN/submission-summaries?page=1&limit=25), [page 2](https://api.akindo.io/public/wave-hacks/jaMZjqPOBsLXvjdG/waves/3PmLlGnMksMAqZBN/submission-summaries?page=2&limit=25)). These are primary themes, not official tracks:

| Primary theme | Entries | Examples |
|---|---:|---|
| Finance, payments, and risk | 17 | ProofVault, Novapay, VeilFactor, ZeroCovenant |
| Marketplaces, procurement, and games | 7 | VeilTender, NightBid, CloakTix, The Hall |
| Physical goods, sensors, and field evidence | 6 | GYOTAK, BACCHIRI!, ThermoSeal, Lotproof |
| Governance and reporting | 5 | NightPoll, Hushpoll, Blind Panel, Murmur, VEILOS |
| Agents, AI, and inheritance | 5 | Mandate, REMIT, EvalSeal, NightVault, KeeProxy |
| Credentials, employment, and healthcare | 4 | Equilux, Kola ID, LeaseProof, ZKlinic |
| Proof and developer tools | 4 | Tell, ThumbSeal, Disclosure Ledger, Sealed Disclosure |

The list did not show a direct consumer recall-claim, shared relief-voucher, or prior-authorization deadline project. This is a snapshot, not a claim of global novelty. WageFloor sits near Equilux; SafeAddress sits near Kola ID and LeaseProof.

## What To Borrow

[Wave 1 grants](https://api.akindo.io/public/wave-hacks/jaMZjqPOBsLXvjdG/waves/93kamlaZdFzG7oaA/submission-summaries?page=1&limit=25) · [Wave 2 grants](https://api.akindo.io/public/wave-hacks/jaMZjqPOBsLXvjdG/waves/nPmLlGnMksMAqZBN/submission-summaries?page=1&limit=25).

| Project | Evidence a judge could inspect |
|---|---|
| [PollPower](https://github.com/PollPower/contracts) | A settlement flow backed by a signed meter reading, with on-chain records. |
| [BACCHIRI!](https://github.com/commun-platform/midnight_buildathons_private_sensor2026) | A Preprod verifier checks an outcome against a policy without seeing raw sensor readings. |
| [GYOTAK](https://github.com/takutakuhuahin/gyotak-midnight) | Mainnet purchase proofs on a real ordering flow, with the buyer kept off-chain. |
| [Stock & Foil](https://github.com/RaYYeR220/stock-and-foil) | A wallet-free duplicate check across two registries, with its limitations published. |
| [Equilux](https://github.com/AustinChris1/Equilux) | A reporting circuit that tests false claims and omissions, and separates payroll provider from regulator. |
| [Tell](https://github.com/RohanGlitched/tell) | Ballot deployments showing a privacy failure and its fix side by side. |
| [VINPassport](https://github.com/VINPassport/VINPassport) | A rejected mileage decrease, with the browser simulation labeled separately from real transactions. |

Copy the obvious pass/fail moment, distinct roles, and verifiable deployment evidence. Skip broad platforms and unsupported privacy claims. Midnight's [private state guide](https://docs.midnight.network/guides/build-a-private-smart-contract.md) shows how Compact witnesses and `disclose()` control what reaches the ledger. The [ZK loan tutorial](https://docs.midnight.network/tutorials/zk-loan/smart-contract.md) shows a proof over an issuer-signed record. Neither can certify that the issuer told the truth about the original event.

## Five Ideas

Working names only. Every demo uses synthetic private records and, where useful, publicly documented policy or product data. None assumes a real integration or sponsor endorsement.

### 1. RecallKey: one remedy per recalled item

**Problem:** The [U.S. Consumer Product Safety Commission](https://www.cpsc.gov/Recalls/2024/Samsung-Recalls-Slide-In-Electric-Ranges-Due-to-Fire-Hazard) announced a recall of about 1.12 million Samsung ranges after reports of approximately 250 fires and 40 injuries. The remedy was a free set of knob locks or covers. The incident establishes the safety issue, not that Samsung had a privacy or duplicate-claim problem.

**Build:** One retailer attests to a product credential. A manufacturer publishes an affected model list. Compact checks an authentic credential, an affected model, and an unused marker derived from a stable, random per-item secret and the recall ID. Two fulfillment desks share spent markers without sharing receipts or serials; the second claim fails. Use publicly listed models and synthetic receipts. The issuer must preserve the per-item secret across reissue. Resale, ownership disputes, and actual fulfillment are out of scope.

**Why Midnight:** A single manufacturer could use its own database. The added value is multi-party acceptance and shared claim state without pooling the customer records. Compare with the existing manufacturer request form before making a production claim.

### 2. AidOnce: one relief voucher across independent desks

**Problem:** The [World Food Programme](https://innovation.wfp.org/project/building-blocks) reports that its Building Blocks platform helped avoid US$324 million in unintended overlapping assistance across operations. This is WFP's estimate, not confirmed fraud or money our prototype would recover.

**Build:** One vetted enrollment partner issues a private voucher for one deliberately non-stackable distribution. Compact checks that a participating desk can accept it and that its program-specific marker is unused. Desk A redeems it, Desk B cannot redeem it again, and a voucher from a different program still works. Names, ID numbers, and addresses do not go on the shared ledger.

**Why Midnight:** Independent desks can use a common verification rule without sharing a beneficiary spreadsheet. WFP already addresses aid coordination, so pitch a narrow private voucher option. A real program owns enrollment, reissue, deduplication, and appeals; compatible aid must remain stackable.

### 3. CareClock: show a late decision without sharing the medical file

**Problem:** The [CMS prior-authorization rule](https://www.cms.gov/newsroom/fact-sheets/cms-interoperability-and-prior-authorization-final-rule-cms-0057-f) requires certain U.S. payers to send expedited decisions within 72 hours and standard decisions within seven calendar days, generally from 2026. The deadlines apply to covered requests, not all payers or drugs.

**Build:** Compact checks a payer-attested intake receipt and decision receipt tied to the same private case, then verifies elapsed time against the applicable policy. A clinic can prove that a documented urgent decision missed 72 hours without publishing patient name, diagnosis, case number, or exact timestamps. Demo a decision at the boundary, one after it, and a mismatched receipt that fails.

**Why Midnight:** A clinic, payer, and reviewer can agree on the calculation without passing the claim file around. The prototype proves documented lateness only; it cannot prove a non-response, determine whether a denial was correct, or require a payer to sign.

### 4. WageFloor: flag an underpaid shift without posting a payslip

**Problem:** The [U.S. Department of Labor](https://www.dol.gov/agencies/whd/data) recovered more than US$259 million in back wages for 176,957 workers in fiscal 2025. That's the agency total, not all minimum-wage cases or a market forecast.

**Build:** For one jurisdiction and a straight-time shift, Compact compares authenticated hours and gross pay against a public minimum rate using integer arithmetic. A worker controls whether to present the proof to a legal clinic. Demo one underpaid shift, one compliant shift, and a forged record that fails without publishing exact hours or wages.

**Why Midnight:** Unlike Equilux's aggregate reporting, this is a worker-controlled check of an individual claim. Tips, deductions, overtime, and false payroll are out of scope. If workers cannot get authenticated records, the proof is not useful for those cases.

### 5. SafeAddress: prove residency without giving out a home address

**Problem:** [Washington's Address Confidentiality Program](https://www.sos.wa.gov/statewide-programs/address-confidentiality-program-acp) issues substitute addresses and authorization cards so eligible participants can use government services without putting home, work, or school addresses on new public records. The program exists already and does not guarantee safety.

**Build:** With a synthetic issuer, a holder proves they have a current credential for a service area without handing over their street address or name for that check. Compact verifies an approved issuer, the area, and current validity. An expired, revoked, or wrong-area credential fails. Share issuer and revocation state, not a list of participants.

**Why Midnight:** Multiple entities could use the same verification rules without a shared database of people served. An existing card or off-chain signed credential may suffice for one verifier; proceed only if shared revocation across independent agencies solves a real gap. Do not pitch this as replacing enrollment or guaranteeing anonymity.

## Initial Ranking (Superseded)

**Best build under this deadline: RecallKey.** The public model list is accessible, the demo does not need a brand integration, and the shared rejection is easy to understand. **Best mission if we validate the workflow: AidOnce.** CareClock is a stronger fit for a healthcare pitch but carries a higher issuer-adoption risk.

The user passed on AidOnce and chose to start SafeAddress. RecallKey and the other proposals are parked. The working name was later replaced with **Incola** (November 28, 2026), Latin for a resident. Earlier notes retain the working name.

For any idea, list the public ledger fields and who sees the witness. Use a locally controlled proof server for sensitive witnesses, not a hosted demo. This shell found Windows' file-compression `compact.exe`, not the Midnight compiler, and did not find Docker on PATH. Toolchain setup and a real proof submission remain untested.

## SafeAddress Design V1

**One job:** Prove you live in a requested area without giving out your home address. SafeAddress is for requests that need a fact about where you live, not your exact location. School district eligibility is one use case, alongside library cards, resident discounts, and other local services. This does not replace identity checks, emergency dispatch, or delivery to a physical address. A substitute mailing address through an approved forwarding service is a separate feature, not part of this proof demo.

**Existing workflow:** [Washington's ACP school guidance](https://www.sos.wa.gov/statewide-programs/address-confidentiality-program-acp/agencies-and-businesses#Schools) says the program sends a letter verifying the assigned district and schools on request. Interview an issuer and staff at two kinds of service. Ask what they actually need to know, whether they can accept a current digital confirmation, and what happens after a move. The library in the demo is fictional; demand and acceptance are unverified. If an issuer-operated digital check or signed letter already meets their needs, do not add a ledger just to enter a hackathon.

### Demo Workflow

1. **Issuer:** A mock office issues two private eligibility credentials to one fictional resident: one for their school district and one for their city. In a pilot the authorized office would do its usual address check. SafeAddress itself does not collect street addresses, IDs, or documents. Credentials are bound to holder-controlled secrets. The issuer publishes a single commitment to the current active set.
2. **Holder:** A school asks for district eligibility. A library asks for city residency. The holder sees what each service requests and decides whether to generate its proof locally. Both requests use fixed, approved policies. There is no arbitrary address or zone lookup.
3. **Verifier:** Each service checks the proof receipt for its own short-lived session and the current registry version. It sees **Residency confirmed** or **Not confirmed; use another verification method**. It already knows the area it asked about, not a street address. A receipt for one service or an old session cannot satisfy the other.
4. **Revocation demo:** The holder moves to another district within the same city. The issuer removes only the old district credential. A new school request for the old district fails. The city library check still passes after the holder refreshes the city credential's private membership data.

### Implementation And Privacy

- **Issuance:** A real issuer checks its existing residency record or handles address evidence under its normal process. SafeAddress receives only the verified area, not the evidence. In the demo, a TypeScript issuer uses a fictional, pre-verified record. The holder generates a separate random secret per credential and shares its commitment with the issuer, not the secret. The credential leaf commits to the area type, area code, and holder commitment with a random opening. The holder receives the private credential opening and membership path.
- **Contract:** `publishRoot` accepts a new root only from the authorized issuer and advances a registry version hash. `proveResidency` rebuilds the leaf from private inputs, checks that the path proves membership for that exact leaf under the current root, and compares the credential area with the requested policy. The root is the issuer's attestation; no address lookup or separate per-credential signature runs in Compact.
- **Verification:** A TypeScript verifier creates a fresh random challenge and keeps the expected service policy, expiry, and consumed status off-chain. The local prover receives the private credential, challenge, and holder secret. Compact records a hash of the challenge, policy, and current version as the receipt. The verifier accepts only a matching receipt in confirmed state for its unexpired, unused session and the current root version. It never receives the credential opening or the holder secret.
- Use Compact for an issuer-controlled active credential Merkle root and version. The first contract uses a fixed-depth, four-slot tree with matching Compact-runtime hashes in TypeScript. For the MVP, revocation or scheduled expiry means removal by the issuer; automatic credential expiry is not implemented. The mock issuer privately refreshes paths after a root update.
- The testnet receipt binds a fresh private challenge, the approved service policy, and the active registry version. The policy fixes the area type and area. The verifier computes its expected receipt from the session, checks the latest confirmed version, and consumes the session once. A city credential cannot satisfy a district policy. Only the authorized issuer may change the root.
- Do not put names, addresses, credential IDs, area assignments for individuals, or participant lists on-chain. Use generated fixtures and a locally controlled prover. The verifier learns the answer for the area it named, and the public testnet still exposes transaction metadata and timing. This is not an anonymity claim. Real deployment would need issuer and service approval, a safety review including public metadata, and a fallback. Do not enroll real participants.
- Start with one issuer, one compiling proof circuit, and two policies that use that same circuit. The demo shows approved requests in two settings and a targeted revocation. A remote verifier is useful only if it needs current status without having to call the issuer for each check. No maps, outside service integrations, document uploads, mail forwarding, or production login in v1.

### Build Order

1. **Check the toolchain with the official sample.** On this Windows machine, Node 22 is present, WSL reports no installed distro, and neither Docker nor the Midnight compiler was found on PATH. Windows' `compact.exe` is unrelated. Use WSL with a Linux distro or an existing Linux environment. Run Midnight's [Hello World](https://docs.midnight.network/getting-started/hello-world.md) deployment and integration test before submitting a SafeAddress transaction. The [support matrix](https://docs.midnight.network/relnotes/support-matrix.md) lists Compact `0.36.1`, Midnight.js `5.0.1`, and proof server `9.0.2` for Preprod. Pin compatible versions and check them again at setup.
2. **Write `contracts/safe-address.compact`.** Give the issuer authenticated control of the active root and version. Verify membership, the holder secret, and the requested area against one of two approved policies. Write a receipt bound to the exact challenge, policy, and registry version, with no duplicate receipt for that session. First check that the TypeScript fixture tree and Compact compute the same root.
3. **Drive it from a TypeScript demo script.** Run the same proof flow for a district request and a city request with the fictional holder's local witness. Revoke only the district credential and fail a fresh district request without creating a new receipt. Refresh the city credential's path and show the library still confirms residency. Also test a wrong holder secret, cross-service substitution, unauthorized root update, a stale path, and a used request.
4. **Add one React app with three views.** The issuer issues or revokes demo credentials; the holder reviews and proves a request; the verifier selects a demo service and sees the confirmed outcome. Reuse the TypeScript proof code. The verifier keeps short-lived sessions and checks the current confirmed registry version. No real-service logins or identity matching in this prototype.
5. **Record the proof on Preprod.** Once the local flow passes and testnet fees are funded, deploy the same contract, show the successful receipt and root update in the explorer, and confirm the revoked attempt creates no receipt. Negative circuit results need not have transaction hashes. Document which actions ran live, show the public fields, and prepare the repository, demo, and deck.

**First deliverable:** a command-line run with fictional data that confirms both scopes, then rejects only the revoked district credential. UI work starts after that. This checks what the credential holder qualifies for, not who they are. A service that needs identity must handle that separately.

### Build Status (November 28, 2026)

- `npm run check`, all 14 local tests, and `npm run demo` passed. The new synthetic issuer refuses requests against missing, pending, withdrawn, or out-of-area records and uses the holder key on its own verified enrollment. The district and library examples use the same issuer but separate credentials. No one has verified a real residence.
- `npm run verify:compact` pins Compact `0.36.1`, compiles without proving keys, and runs the generated contract tests. The harness creates a fresh circuit context for each request; its rejection cases include a forged opening, a wrong holder, an unknown policy, replay, stale paths, and unauthorized or stale issuer updates. These generated-code tests have not run yet.
- Windows: the [official Compact archive](https://github.com/midnightntwrk/compact/releases/tag/compactc-v0.36.1) matched its checksum. WSL still listed no installed distro; the original Ubuntu import had not returned. A portable Linux fallback could not find its QEMU launcher. No second import, virtualization change, or remote publication was made.
- Next: use a working Linux environment for `npm run verify:compact`, then `npm run compile:compact` and `npm run test:compact`. With [Midnight's proof server](https://docs.midnight.network/getting-started/installation) `9.0.2` listening on loopback, run `npm run prove:local`. On Windows the runner correctly stopped at missing proving artifacts. The optional `generate_proof` workflow path has not been dispatched. No generated proof, independent verification, or Preprod transaction is claimed.

### Signed issuance and ledger checks (November 28, 2026)

- The issuer now verifies a real Ed25519 signature before issuing from a fictional source record. Separate tests reject a different signer, a changed service or holder, and replayed or expired approvals. No actual institution has signed a residency statement or supplied personal records.
- Replaced the prover-response digest with a transaction-bound proof request, validation against the locally deployed verifier keys, and a receipt read from the applied ledger state. A ledger-v9 smoke test successfully deployed an empty test contract. It rejected an expired transaction and a transaction for a different network. These are local ledger results, not a residency proof or a Preprod deployment.
- A pinned [container2wasm Linux image](https://github.com/ktock/demo-images/tree/9ff24d9e8e1fa9873ce31176706bf431d48770ac) booted without uploading source or changing firmware. Its 128 MiB guest exhausted memory before the official compiler could print its version (guest kernel OOM, status 137). The Windows administrator prompt to enable WSL was canceled; the feature remains disabled. No build artifacts or proof came from those attempts.
- Final local run: type checking, all 19 tests, and `npm run demo` passed. `npm run prove:local` stopped at missing proving artifacts as intended. The next check remains `npm run verify:compact` on Linux with sufficient memory, then key generation and the residency transaction.

### Service desk and resident pass (November 28, 2026)

- Replaced the single scenario form with two loopback origins and separate Node processes. The desk creates expiring invitations; the resident reviews the claim and explicitly shares or declines. Private fields are visible in the pass only. The desk displays the body it accepted, not a curated summary of supposed disclosures.
- Local design: use the familiar service counter and resident pass as the two workspaces. The inbox starts empty; the receipt appears only after verification. No decorative "private" badge is treated as evidence.
- The browser builds a real randomized [BBS selective-disclosure presentation](https://github.com/digitalbazaar/bbs-signatures) from a synthetic issuer credential. Midnight runtime hashes supply the service-specific registry versions; the Compact proving path is separate and still unverified. The desk checks a pinned key, audience, challenge, service, expiry, current version, and one-time acceptance.
- Test run: type check, 25 tests, and command-line model passed. A Chromium walkthrough compared the exact POST payload with the displayed receipt, saw no presentation on decline, saw a real replay rejection, and verified that a city request succeeds after the district move. The app fits a 390 px viewport. No public deployment, institution integration, or testnet transaction took place.
### Native Preview implementation audit (November 28, 2026)

- Removed the BBS app, fake enrollment, old wallet UI, move/reset simulation, and BBS dependency. The default app now runs a Midnight service desk and a separate loopback resident process. Fictional institutions and test records are not loaded by either service. Policies and scopes are operator-supplied at deployment.
- Pinned implementation guidance: [creator code-review skill](https://github.com/neromtoobad/creator-skills/blob/59821d91934c12e5f7bb2b2a58536178572145d2/skills/code-review-skill/SKILL.md), [Midnight browser DApp guide](https://docs.midnight.network/guides/browser-dapp.md), [network environments](https://docs.midnight.network/guides/networks-and-environments.md). The Lace v4 discovery key is randomized: resolve by RDNS and API version. Submission returns no hash; derive it from the actual balanced ledger bytes. No hosted proving endpoint accepts holder inputs.
- Live **read-only** evidence: the desk browser read Preview block 306807, hash `210ead4df7bbba6ca1e37b8832ed044e5ebe527a50298f8ed960efab5e00d26e`. The GraphQL action lookup also returned an empty result for an absent hash. Neither is a SafeAddress transaction. The desk and wallet both disabled approval when no trusted deployment/build was available.
- `npm run check` and 25 tests passed. That includes native ledger serialization and unit/rejection tests with synthetic indexer responses. The local browser exposed no successful receipt and reported no JavaScript errors. The native compiler gate and proof gate **did not pass on this Windows host**: no functioning Compact 0.36.1 Linux environment or proving artifacts. No wallet transaction was requested or submitted.
- Open acceptance test: build the new contract with proving keys, execute the full local proof, deploy using user-controlled Preview Lace/DUST, confirm the indexed deployment, provision a checked holder, and confirm/export one real `proveResidency` receipt. No institution, mainnet deployment, submission readiness, or network residency-proof success is claimed. Earlier sections describing the BBS implementation are historical, not instructions for the current app.

### Signed enrollment check (November 28, 2026)

- The live issuer no longer accepts an operator flag as evidence of residence. It verifies a separate, pinned record-source signature. Both issuance and subsequent local root audits check the approval; the holder's witness does not include the source signature. Source authorization is an off-chain trust decision, not an automatic determination of where a person lives.
- Thirty tests passed, including actual CLI subprocesses and a separate loopback issuer HTTP server using isolated synthetic identities. Rejected cases include altered scopes, wrong keys, expired or reused approvals, and a second attempt after revocation. No real issuer was provisioned and no personal data was used.
- The full local ledger gate now targets both native circuits and revocation. On this Windows host it stopped before deployment at the missing compiled build. No native residency proof or Preview transaction is claimed.

### Workspace navigation and disclosure copy (November 28, 2026)

Latest landing pass: the walkthrough follows a signed note, the resident's choice and the service's receipt. The privacy slip compares readers; it is not a completed check. The neighborhood diagram is an original illustration with no addresses, location lookup or map requests. Selecting a place highlights the matching map symbol. All four pages use Arial (device sans-serif fallback), including the italic accent. Browser checks covered 320, 390, 768 and 1360 px, keyboard use and reduced motion; the map explanations and FAQ also work without JavaScript.

- The old desk put three small links under a large role title. After the title scrolled away it was easy to lose track of which origin was open. We kept the approved ivory cover and green italic headline accent. Inside the app: one sans-serif family, a forest-green current destination, 44 px minimum phone destinations, and one evidence panel separate from the action that might produce it.
- [GOV.UK service navigation](https://design-system.service.gov.uk/components/service-navigation/) separates service identity from destinations; [USWDS side navigation](https://designsystem.digital.gov/components/side-navigation/) marks the current page inside a stable set of links. We used those principles for a server-rendered role switcher. [GitHub's account guide](https://docs.github.com/en/account-and-profile) separates task navigation from the page heading. [GOV.UK's footer](https://design-system.service.gov.uk/components/footer/) informed the small destination groups at the foot of the overview. None of these sites' branding or assets are used.
- Read the pinned [creator skills](https://github.com/neromtoobad/creator-skills/tree/59821d91934c12e5f7bb2b2a58536178572145d2/skills): UI inspiration, layout advisor, web artifacts builder, anti-AI-slop writing, and code review. The pinned writing guide links to a vocabulary appendix absent from that revision. We kept the existing native HTML stack; a component framework or hosted font wouldn't improve the separation between issuer and resident.
- Copy decisions: an issuer checks a signature, not someone's GPS location. Signing, submitting and verifying are distinct decisions. The public disclosure table describes contract fields, not observed user activity. We rejected an activity chart and any sample success receipt. The public service-area examples aren't customers.
- Browser checks on all four local routes at 1360, 390 and 320 px: no horizontal page overflow, correct current role, separate issuer controls, and blocked actions with no trusted Preview deployment. Also checked JavaScript-off navigation, reduced motion, mobile menu and field-guide controls, return navigation with invitation fragments, and rejection of an invalid invitation. These checks did not submit a Midnight transaction.

## 2026-11-28: One typeface and fewer links

- The landing page keeps its guide and task links. The desk, resident and issuer pages no longer list other destinations: the logo leads home, the heading names the task, and the invitation, wallet and receipt actions stay in place.
- The hero sets the typeface for all four pages: Arial, with a device sans-serif fallback. Removed the unused Instrument Serif files. Edge reported Arial for each page title and Arial Italic for the hero accent at 320, 390 and 1360 px. Text and form controls matched the hero family; there were no font downloads or horizontal page overflow. The mobile menu and invitation handoff passed.
- [Full-proof CI run 46177995240](https://github.com/eminentcodes/incola/actions/runs/46177995240) generated the keys and checked real proofs on a local ledger using synthetic enrollment. The compiled contract test also passed locally. This is not evidence of an Incola deployment or a residency transaction on the public Preview network; both remain unconfirmed.

## 2026-11-28: Navigation inside the app

The brand-only header made the route back to the landing page clear but left no direct way to find a receipt or change workspace. Each workspace now has a short row of links to its own tasks and one **Switch workspace** control. Marketing links stay on the landing page. The issuer link never carries an invitation or receipt code.

Checked all three workspaces in Edge at 320, 390 and 1360 px. Each shortcut focused its heading below the sticky bar. Keyboard opening, Escape, changing workspace, and basic links without JavaScript worked. The browser kept the invitation and receipt parameters across section changes, Back and reload. These navigation checks did not sign or send a transaction.

