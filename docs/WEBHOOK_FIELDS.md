# Webhook Field Documentation

## Endpoint
```
POST https://your-domain.com/api/webhooks/lead
```

## Expected JSON Structure

```json
{
  "name": "John Doe",
  "email": "john@company.com",
  "company": "Acme Corp",
  "phone": "+1 (555) 123-4567",
  "title": "VP of Sales",
  "source": "WEB_FORM",
  "linkedin": "linkedin.com/in/johndoe",
  "location": "San Francisco, CA",
  "campaignId": "camp-123"
}
```

## Required Fields

| Field | Type | Description | Example |
|-------|------|-------------|---------|
| `name` | string | Full name of the lead | `"John Doe"` |
| `email` | string | Email address (must be unique) | `"john@company.com"` |

## Optional Fields

| Field | Type | Description | Example |
|-------|------|-------------|---------|
| `company` | string | Company name | `"Acme Corp"` |
| `phone` | string | Phone number | `"+1 (555) 123-4567"` |
| `title` | string | Job title | `"VP of Sales"` |
| `source` | string | Lead source (see values below) | `"WEB_FORM"` |
| `linkedin` | string | LinkedIn profile URL | `"linkedin.com/in/johndoe"` |
| `location` | string | Location | `"San Francisco, CA"` |
| `campaignId` | string | Campaign identifier | `"camp-123"` |

## Source Values

Use these exact values for the `source` field:

- `WEB_FORM` - Website contact/demo form
- `CAMPAIGN` - Email or marketing campaign
- `LINKEDIN` - LinkedIn ads or organic
- `REFERRAL` - Existing customer referral
- `CONFERENCE` - Trade show or event
- `COLD_OUTREACH` - Outbound prospecting
- `WEBHOOK` - Generic webhook
- `MAKE_COM` - Make.com scenario
- `API` - Direct API call
- `OTHER` - Uncategorized

## Response

### Success (201 Created)
```json
{
  "status": "created",
  "leadId": "cmqtph6ss0001pkjwchs9jzgj"
}
```

### Duplicate Detected (200 OK)
```json
{
  "status": "duplicate",
  "message": "Lead already exists with matching details",
  "matchedLeadId": "cmqtph6ss0001pkjwchs9jzgj"
}
```

### Lead Updated (200 OK)
```json
{
  "status": "updated",
  "leadId": "cmqtph6ss0001pkjwchs9jzgj"
}
```

### Error (400 Bad Request)
```json
{
  "error": "name and email are required"
}
```

## Example Requests

### cURL
```bash
curl -X POST https://your-domain.com/api/webhooks/lead \
  -H "Content-Type: application/json" \
  -d '{
    "name": "John Doe",
    "email": "john@company.com",
    "company": "Acme Corp",
    "source": "WEB_FORM"
  }'
```

### JavaScript (fetch)
```javascript
const response = await fetch('https://your-domain.com/api/webhooks/lead', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    name: 'John Doe',
    email: 'john@company.com',
    company: 'Acme Corp',
    source: 'WEB_FORM'
  })
});

const data = await response.json();
console.log(data);
```

### Make.com HTTP Module

In your Make.com scenario, add an HTTP module after your webhook trigger:

- **URL:** `https://your-domain.com/api/webhooks/lead`
- **Method:** `POST`
- **Headers:**
  - `Content-Type`: `application/json`
- **Body (raw JSON):**
```json
{
  "name": "{{1.name}}",
  "email": "{{1.email}}",
  "company": "{{1.company}}",
  "phone": "{{1.phone}}",
  "title": "{{1.title}}",
  "source": "{{1.source}}",
  "linkedin": "{{1.linkedin}}",
  "location": "{{1.location}}",
  "campaignId": "{{1.campaign_id}}"
}
```

Replace `{{1.field}}` with the actual field names from your webhook trigger.

## Duplicate Detection

The webhook automatically detects duplicates:

- **Full duplicate** (same name + company + phone): Stored in `DuplicateLead` table, visible in the Pipeline page's Duplicates modal
- **Partial match** (same email, different details): Updates the existing lead with new information

## Testing

Use the test script to send sample leads:

```bash
cd leadflowx-app
npx tsx test-webhook.ts
```

This sends 3 test leads to your Make.com webhook URL with unique emails (timestamp appended).
