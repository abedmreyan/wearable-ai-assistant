# API Documentation

This document provides detailed API documentation for the Wearable AI Assistant backend.

## Base URL

```
Production: https://<your-function-app>.azurewebsites.net/api
Local:      http://localhost:7071/api
```

## Authentication

Currently, API endpoints are configured with anonymous access for development.
In production, configure Azure AD or API key authentication.

---

## Interactions API

### List Interactions

Returns a list of all interactions for a user.

```http
GET /interactions?userId={userId}
```

**Query Parameters:**
| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| userId | string | No | User ID (default: "default-user") |

**Response:**
```json
{
  "interactions": [
    {
      "id": "uuid",
      "timestamp": "2024-01-15T10:30:00Z",
      "summary": "Discussion about project timeline...",
      "status": "complete",
      "speakerCount": 2
    }
  ]
}
```

### Get Interaction

Returns detailed information about a single interaction.

```http
GET /interactions/{id}?userId={userId}
```

**Path Parameters:**
| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| id | string | Yes | Interaction ID |

**Response:**
```json
{
  "id": "uuid",
  "userId": "default-user",
  "timestamp": "2024-01-15T10:30:00Z",
  "audioUrl": "https://storage.blob.core.windows.net/...",
  "transcript": "Full transcript text...",
  "speakers": [
    {
      "speakerId": "Speaker A",
      "speakerName": "John Smith",
      "text": "Hello, how are you?",
      "startTime": 0.0,
      "endTime": 2.5
    }
  ],
  "summary": "AI-generated summary...",
  "status": "complete",
  "createdAt": "2024-01-15T10:30:00Z",
  "updatedAt": "2024-01-15T10:35:00Z"
}
```

### Get Speaker Suggestions

Returns speaker identification suggestions for each transcript segment.

```http
GET /interactions/{id}/suggestions?userId={userId}
```

**Response:**
```json
{
  "suggestions": [
    {
      "segmentIndex": 0,
      "confirmed": false,
      "currentLabel": "Speaker A",
      "suggestions": [
        {
          "id": "speaker-uuid",
          "name": "John Smith",
          "avatarColor": "#22d3ee",
          "confidence": 0.85
        }
      ]
    }
  ]
}
```

### Submit Feedback

Confirm or correct speaker identification.

```http
POST /interactions/{id}/feedback?userId={userId}
Content-Type: application/json

{
  "segmentIndex": 0,
  "confirmedSpeakerId": "speaker-uuid",
  "action": "confirm"
}
```

**Request Body:**
| Field | Type | Required | Description |
|-------|------|----------|-------------|
| segmentIndex | number | Yes | Index of the transcript segment |
| confirmedSpeakerId | string | Yes | ID of the confirmed speaker |
| action | string | Yes | "confirm", "reject", or "change" |

---

## Speakers API

### List Speakers

Returns all speakers enrolled for a user.

```http
GET /speakers?userId={userId}
```

**Response:**
```json
{
  "speakers": [
    {
      "id": "uuid",
      "name": "John Smith",
      "profileId": "azure-profile-id",
      "enrollmentStatus": "enrolled",
      "enrollmentCount": 3,
      "avatarColor": "#22d3ee",
      "interactionCount": 15,
      "lastSeenAt": "2024-01-15T10:30:00Z",
      "createdAt": "2024-01-01T00:00:00Z"
    }
  ]
}
```

### Create Speaker

Creates a new speaker profile.

```http
POST /speakers?userId={userId}
Content-Type: application/json

{
  "name": "Jane Doe"
}
```

**Response:** `201 Created`
```json
{
  "id": "uuid",
  "name": "Jane Doe",
  "profileId": "azure-profile-id",
  "enrollmentStatus": "pending",
  "enrollmentCount": 0,
  "avatarColor": "#f472b6"
}
```

### Delete Speaker

Deletes a speaker and their Azure voice profile.

```http
DELETE /speakers/{id}?userId={userId}
```

**Response:** `204 No Content`

### Enroll Voice Sample

Uploads a voice sample for speaker enrollment.

```http
POST /speakers/{id}/enroll?userId={userId}
Content-Type: audio/wav

<binary audio data>
```

**Response:**
```json
{
  "speaker": { ... },
  "enrollment": {
    "status": "Enrolling",
    "enrollmentsCount": 2,
    "remainingEnrollments": 1
  }
}
```

---

## Webhooks API

### List Webhooks

Returns all registered webhooks for a user.

```http
GET /webhooks?userId={userId}
```

**Response:**
```json
{
  "webhooks": [
    {
      "id": "uuid",
      "name": "My Task Manager",
      "url": "https://example.com/webhook",
      "secret": "****",
      "events": ["interaction.summarized", "action.note"],
      "enabled": true,
      "failureCount": 0,
      "lastTriggered": "2024-01-15T10:30:00Z"
    }
  ]
}
```

### Create Webhook

Registers a new webhook endpoint.

```http
POST /webhooks?userId={userId}
Content-Type: application/json

{
  "name": "My Integration",
  "url": "https://example.com/webhook",
  "secret": "my-secret-key",
  "events": ["interaction.summarized"]
}
```

**Available Events:**
- `interaction.created` - New interaction started
- `interaction.transcribed` - Transcription complete
- `interaction.summarized` - Summary generated
- `action.note` - "Start a note" phrase detected
- `action.remember` - "Remember this" phrase detected
- `action.summarize` - "Summarize" phrase detected

**Response:** `201 Created`

### Update Webhook

Updates an existing webhook.

```http
PATCH /webhooks/{id}?userId={userId}
Content-Type: application/json

{
  "enabled": false
}
```

### Delete Webhook

Removes a webhook registration.

```http
DELETE /webhooks/{id}?userId={userId}
```

**Response:** `204 No Content`

### Test Webhook

Sends a test payload to the webhook endpoint.

```http
POST /webhooks/{id}/test?userId={userId}
```

**Response:**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Webhook test successful"
}
```

---

## Webhook Payload Format

All webhook deliveries include the following headers:

| Header | Description |
|--------|-------------|
| `Content-Type` | `application/json` |
| `User-Agent` | `WearableAI-Webhook/1.0` |
| `X-Webhook-Event` | Event type (e.g., `interaction.summarized`) |
| `X-Webhook-Timestamp` | ISO 8601 timestamp |
| `X-Webhook-Signature` | HMAC-SHA256 signature (if secret configured) |

**Payload Structure:**
```json
{
  "event": "interaction.summarized",
  "timestamp": "2024-01-15T10:35:00Z",
  "data": {
    "interactionId": "uuid",
    "summary": "Meeting discussed...",
    "keyPoints": ["Point 1", "Point 2"],
    "actionItems": ["Action 1"],
    "speakers": ["John Smith", "Jane Doe"]
  }
}
```

### Verifying Signatures

```javascript
const crypto = require('crypto');

function verifySignature(payload, signature, secret) {
  const expected = crypto
    .createHmac('sha256', secret)
    .update(JSON.stringify(payload))
    .digest('hex');
  
  return `sha256=${expected}` === signature;
}
```

---

## Error Responses

All error responses follow this format:

```json
{
  "error": "Error message describing what went wrong"
}
```

**Common HTTP Status Codes:**
| Code | Description |
|------|-------------|
| 400 | Bad Request - Invalid input |
| 404 | Not Found - Resource doesn't exist |
| 500 | Internal Server Error |

