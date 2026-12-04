# EventForce participant referral network

## Intended participant journey

1. An existing participant opens the Participant Portal and requests their personal referral link.
2. EventForce creates a high-entropy, single-purpose invitation token. Only its hash is stored.
3. The participant shares the link directly with another person.
4. The new person opens the link, enters their own details and verifies control of their phone number with OTP.
5. The new person explicitly accepts the privacy notice and independently selects WhatsApp and SMS preferences.
6. EventForce creates or matches the participant record and records the introducing participant.
7. The new participant can generate their own referral link after their phone is verified.

## Important separation

- A referral adds a person to the organisation's participant network; it does not register them for an event.
- A referral does not grant consent to WhatsApp, SMS, email, or event campaigns.
- Event invitations remain a separate action and require the relevant communication permission.
- Existing phone numbers are matched within the organisation to avoid duplicate participant records.
- Referral attribution must never allow one organisation to reference another organisation's participant.

## Database support

Migration `006_participant_referral_network.sql` adds:
- `participants.introduced_by_participant_id` for the inviter relationship.
- `participants.referral_code` for a non-secret display identifier.
- `participants.referral_source` to distinguish direct, participant, organiser, and officer additions.
- `participant_referrals` for hashed, expiring invitation tokens and acceptance status.

The referral table has RLS enabled and no browser-role policies. Token creation, lookup, expiry, revocation, and acceptance must be performed by trusted Edge Functions. Never expose token hashes or allow a browser client to write referral attribution directly.

## Required server-side checks before launch

- Require a verified inviter identity; do not trust a phone number supplied by the browser or session storage.
- Generate tokens with a cryptographically secure random generator; store only a cryptographic hash.
- Enforce expiry, single-use acceptance, organisation boundaries, and rate limits.
- Verify the invitee's phone independently before creating an active verified participant.
- Record privacy acceptance and WhatsApp/SMS consent separately.
- Enforce duplicate phone checks and make acceptance idempotent.
- Audit inviter, invitee, timestamp, source, and outcome.
- Do not automatically send bulk messages to newly added contacts.

## Implementation status

This change supplies the database foundation and design contract only. The Participant Portal referral controls, secure Edge Functions, OTP-backed inviter proof, and production persistence still need to be implemented and tested before enabling participant referrals in the live app.
