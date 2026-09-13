# Terms and inspection-model improvement

The September 13, 2026 web flow requires explicit acceptance of `/terms` and acknowledgment of `/privacy` before creating a report or uploading media. The separate “Help make home inspections better” checkbox is optional and unchecked. Consent is per report, with the authenticated owner, terms version and server timestamp recorded. Opt-in records retain their notice version, grant time and withdrawal time. Historical and mobile-created reports default to no improvement permission.

Existing unpaid reports can accept from their dashboard detail page before web upload or checkout. Withdrawal remains available at every report status and is idempotent; accepting again or retrying a request cannot turn it back on. Paid historical reports remain available without retroactive consent. The native app’s own onboarding is outside this web change.

## Training is not enabled by this change

There is no collection/export, anonymization or training job in this PR. Consent records are permission evidence, not an assertion that source material is anonymous. A future improvement workflow must:

- Check current permission before preparing examples and again before any linked example is used. Exclude missing, withdrawn or unsupported consent versions.
- Limit inputs to findings, corrections and related feedback for inspection-specific models. Source recordings, unredacted transcripts, identifiable reports, contact details and property identifiers are not training inputs.
- Establish and validate anonymization, including indirect identification risk, before admitting any example. Exclude examples that cannot meet the published standard. Do not equate ID replacement or simple name removal with anonymization.
- Apply withdrawal to pending linked examples; do not rely on an old export or snapshot of consent.
- Bind any improvement contractor to the stated purpose, confidentiality and no-reidentification restrictions. Do not permit unrelated third-party model training.

Operational inference and transcription continue under the existing integrations. Verify provider contracts, training settings and retention before making stronger provider-specific promises. The Privacy Notice discloses actual direct-URL media storage behavior; report passwords do not protect the underlying public Blob URLs.

## Publication and future changes

The operator's legal entity and direct privacy contact were not supplied; the text refers to the Walkthrough provider identified in order/service correspondence instead of inventing corporate details. Confirm those details and obtain legal review for the operating entity, jurisdiction and consumer audience. No enforceability or compliance certification is implied.

Keep published consent versions and wording available for audit. Before changing versions, preserve historical documents and acceptance evidence and implement a version-upgrade flow; the current acceptance endpoint only initializes previously unaccepted reports. Do not retroactively broaden an existing grant.

Drafting references: [OPC consent principle](https://www.priv.gc.ca/en/privacy-topics/privacy-laws-in-canada/the-personal-information-protection-and-electronic-documents-act-pipeda/p_principle/principles/p_consent/), [OPC generative-AI principles](https://www.priv.gc.ca/en/privacy-topics/technology/artificial-intelligence/gd_principles_ai), and [Anthropic's optional model-improvement announcement](https://www.anthropic.com/news/updates-to-our-consumer-terms). The text is original and scoped to Walkthrough's inspected implementation.
