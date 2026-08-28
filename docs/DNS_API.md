# Savannah Cloud DNS Auto-Configure API

Third-party services can detect Savannah Cloud DNS delegation and write records on a customer's behalf using a scoped DNS API key.

## Discovery

Check whether a domain is hosted by Savannah Cloud:

```bash
curl -s "https://api.savannahcloud.com/dns/whois-hosted?domain=example.com"
```

Response:

```json
{
  "domain": "example.com",
  "nameservers": ["ns1.savannahcloud.com", "ns2.savannahcloud.com"],
  "is_savannah": true
}
```

## Creating a DNS API key

Generate a key from the Savannah Cloud dashboard under **Domains → API Keys**. Scope it to a single zone (`*` for org-wide access) and choose permissions:

- `records:read` — list records
- `records:write` — add/replace/delete records
- `zones:read` — list zones

The response includes the raw token once; it is hashed in our database.

## Authenticated requests

Include the key in the `DNS-Api-Key` header:

```bash
curl -H "DNS-Api-Key: sc_..." \
  https://api.savannahcloud.com/dns/v1/zones/example.com/records
```

## Record management

### List records

```bash
curl -H "DNS-Api-Key: sc_..." \
  https://api.savannahcloud.com/dns/v1/zones/example.com/records
```

### Add or replace a record

```bash
curl -X PUT \
  -H "DNS-Api-Key: sc_..." \
  -H "Content-Type: application/json" \
  -d '{"ttl": 300, "contents": ["v=spf1 include:_spf.resend.com ~all"]}' \
  https://api.savannahcloud.com/dns/v1/zones/example.com/records/@/TXT
```

### Delete a record

```bash
curl -X DELETE \
  -H "DNS-Api-Key: sc_..." \
  https://api.savannahcloud.com/dns/v1/zones/example.com/records/mail/TXT
```

## Autoconfigure presets

Apply a known-service record template in one call:

### Resend

```bash
curl -X POST \
  -H "DNS-Api-Key: sc_..." \
  -H "Content-Type: application/json" \
  -d '{
    "subdomain": "@",
    "records": {
      "txt": ["v=spf1 include:_spf.resend.com ~all"],
      "dkim": { "selector": "resend", "value": "..." }
    }
  }' \
  https://api.savannahcloud.com/dns/v1/zones/example.com/autoconfigure/resend
```

### Clerk

```bash
curl -X POST \
  -H "DNS-Api-Key: sc_..." \
  -H "Content-Type: application/json" \
  -d '{
    "subdomain": "accounts",
    "records": {
      "dkim": { "value": "cname.clerk.com" }
    }
  }' \
  https://api.savannahcloud.com/dns/v1/zones/example.com/autoconfigure/clerk
```

### Stripe

```bash
curl -X POST \
  -H "DNS-Api-Key: sc_..." \
  -H "Content-Type: application/json" \
  -d '{
    "subdomain": "@",
    "records": {
      "txt": ["stripe-verification=..."]
    }
  }' \
  https://api.savannahcloud.com/dns/v1/zones/example.com/autoconfigure/stripe
```

### SendGrid

```bash
curl -X POST \
  -H "DNS-Api-Key: sc_..." \
  -H "Content-Type: application/json" \
  -d '{
    "subdomain": "@",
    "records": {
      "txt": ["v=spf1 include:sendgrid.net ~all"],
      "dkim": { "selector": "s1", "value": "..." }
    }
  }' \
  https://api.savannahcloud.com/dns/v1/zones/example.com/autoconfigure/sendgrid
```

## Notes

- The `name` path segment may be `@` for the zone apex.
- Verification records use a 300-second TTL for fast propagation.
- A key can be scoped to one zone or `*` for all zones in the organization.
