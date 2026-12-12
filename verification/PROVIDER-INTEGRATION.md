# BIG LWA verification provider integration

## Current release state

Person and college verification are **not configured**. The site exposes a
fail-closed readiness adapter only. It does not issue verified badges, request
identity documents, collect school passwords, or infer eligibility from an
email domain or profile field.

## Required provider contract

Before opening either flow, connect an approved provider to a server-side
endpoint. The browser must never be allowed to submit its own "verified" claim.
The server must verify the provider's signature and validate:

- the approved issuer and expected audience;
- the signed-in BIG LWA account UID as the subject;
- the claim type (person or college) and its allowed assurance level;
- issue and expiry timestamps, nonce/state, and replay protection.

For college claims, prefer a provider or institution-backed enrollment assertion.
An email address ending in .edu on its own is not proof of current enrollment.
For person claims, use a vetted identity provider's hosted verification flow;
do not build an in-house ID-image or biometric collection path.

## Data minimization

Store only a minimal server-confirmed result: claim type, provider/issuer,
verified timestamp, expiry timestamp, and an opaque provider reference when
needed for audit or revocation. Do not store identity-document images, face
templates, school passwords, full dates of birth, or raw provider payloads in
public profile data. Verification must be private by default; showing a badge
requires a separate, explicit member choice.

The readiness adapter in verification-readiness.js intentionally returns
not_configured until those server-side integrations and credentials exist.
