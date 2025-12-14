// Minimal Azure Bicep Template for Wearable AI Assistant
// Deploy core services only (no OpenAI - requires separate access request)

@description('The name prefix for all resources')
param projectName string = 'wearableai'

@description('The Azure region for deployment')
param location string = resourceGroup().location

// Variables
var storageAccountName = '${projectName}${uniqueString(resourceGroup().id)}'
var cosmosDbAccountName = '${projectName}cosmos'
var speechServiceName = '${projectName}speech'

// Storage Account for audio files
resource storageAccount 'Microsoft.Storage/storageAccounts@2023-01-01' = {
  name: take(replace(storageAccountName, '-', ''), 24)
  location: location
  sku: {
    name: 'Standard_LRS'
  }
  kind: 'StorageV2'
  properties: {
    minimumTlsVersion: 'TLS1_2'
    supportsHttpsTrafficOnly: true
    accessTier: 'Hot'
  }
}

// Blob container for audio uploads
resource audioContainer 'Microsoft.Storage/storageAccounts/blobServices/containers@2023-01-01' = {
  name: '${storageAccount.name}/default/audio-uploads'
  properties: {
    publicAccess: 'None'
  }
}

// Cosmos DB Account (Serverless)
resource cosmosDbAccount 'Microsoft.DocumentDB/databaseAccounts@2023-11-15' = {
  name: cosmosDbAccountName
  location: location
  kind: 'GlobalDocumentDB'
  properties: {
    databaseAccountOfferType: 'Standard'
    consistencyPolicy: {
      defaultConsistencyLevel: 'Session'
    }
    locations: [
      {
        locationName: location
        failoverPriority: 0
        isZoneRedundant: false
      }
    ]
    capabilities: [
      {
        name: 'EnableServerless'
      }
    ]
  }
}

// Cosmos DB Database
resource cosmosDatabase 'Microsoft.DocumentDB/databaseAccounts/sqlDatabases@2023-11-15' = {
  parent: cosmosDbAccount
  name: 'wearable-ai'
  properties: {
    resource: {
      id: 'wearable-ai'
    }
  }
}

// Cosmos DB Containers
resource interactionsContainer 'Microsoft.DocumentDB/databaseAccounts/sqlDatabases/containers@2023-11-15' = {
  parent: cosmosDatabase
  name: 'interactions'
  properties: {
    resource: {
      id: 'interactions'
      partitionKey: {
        paths: ['/userId']
        kind: 'Hash'
      }
    }
  }
}

resource speakersContainer 'Microsoft.DocumentDB/databaseAccounts/sqlDatabases/containers@2023-11-15' = {
  parent: cosmosDatabase
  name: 'speakers'
  properties: {
    resource: {
      id: 'speakers'
      partitionKey: {
        paths: ['/userId']
        kind: 'Hash'
      }
    }
  }
}

resource webhooksContainer 'Microsoft.DocumentDB/databaseAccounts/sqlDatabases/containers@2023-11-15' = {
  parent: cosmosDatabase
  name: 'webhooks'
  properties: {
    resource: {
      id: 'webhooks'
      partitionKey: {
        paths: ['/userId']
        kind: 'Hash'
      }
    }
  }
}

// Azure Cognitive Services - Speech
resource speechService 'Microsoft.CognitiveServices/accounts@2023-05-01' = {
  name: speechServiceName
  location: location
  kind: 'SpeechServices'
  sku: {
    name: 'F0' // Free tier
  }
  properties: {
    publicNetworkAccess: 'Enabled'
  }
}

// Outputs
output storageAccountName string = storageAccount.name
output storageConnectionString string = 'DefaultEndpointsProtocol=https;AccountName=${storageAccount.name};AccountKey=${storageAccount.listKeys().keys[0].value}'
output cosmosDbEndpoint string = cosmosDbAccount.properties.documentEndpoint
output cosmosDbKey string = cosmosDbAccount.listKeys().primaryMasterKey
output speechEndpoint string = 'https://${location}.api.cognitive.microsoft.com/'
output speechKey string = speechService.listKeys().key1

