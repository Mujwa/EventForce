# EventForce primary mobilisation workflow

## Operating model
1. Participants join the EventForce-wide pool independently of any event registration.
2. Pool profiles store verified contact details, geography and separate event-invitation/channel permissions.
3. Organisers create events and set a primary venue/location.
4. An authorised organiser previews an audience by exact ward, constituency, county, country or nearest town.
5. The server returns an eligible count only; participant contact details stay server-side.
6. Campaign dispatch must re-run the same server-side matcher at send time, require the matching channel opt-in, and persist per-recipient provider outcomes.
7. Delivery and event registration are separate. An invitation is not an event registration.

## New database foundation
Migration 013 adds `participant_pool_profiles`, a global phone-unique pool profile table, a nullable link from organisation-scoped participant records, and a private server-only geographic matcher. The matcher returns only verified, consented, active profiles who allow event invitations and opted into the requested channel.

## Audience preview endpoint
`POST /functions/v1/preview-eventforce-pool-audience`
Body:
```json
{ "event_id": "uuid", "scope": "ward", "channel": "whatsapp" }
```
Supported scopes: `ward`, `constituency`, `county`, `country`, `town`.
Supported channels: `whatsapp`, `sms`, `email`.
Requires a signed-in user with `communications.send` permission for the event's organisation. Returns the eligible count only and does not send messages.

## Production gates
- Deploy Edge Functions only after reviewing the complete branch and staging tests.
- Configure the dedicated EventForce WhatsApp number, Meta credentials and approved invitation template.
- Configure and test an SMS provider (Africa's Talking is the planned Kenyan provider).
- Wire campaign dispatch to re-run the pool matcher immediately before sending; never trust a browser-supplied recipient list.
- Build pool join/consent UI and organiser audience preview UI against this schema.
- Test cross-organisation targeting, duplicate phones, opt-outs, webhook callbacks, provider failures and audit logs.
